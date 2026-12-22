import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@/client/components/Spinner";
import { Alert, AlertDescription } from "@/client/components/ui/alert";
import { Button } from "@/client/components/ui/button";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { AuthPageCard, AuthPageShell } from "@/client/features/auth/AuthPage";
import { clearLastProjectId } from "@/client/lib/active-project";
import { captureClientEvent } from "@/client/lib/posthog";
import { authClient, signOutAndRedirect, useSession } from "@/lib/auth-client";
import { usesBetterAuthClient } from "@/lib/auth-mode";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/accept-invitation/$id")({
  head: () => pageHead("Aceptar invitación"),
  beforeLoad: () => {
    if (!usesBetterAuthClient()) {
      throw notFound();
    }
  },
  component: AcceptInvitationPage,
});

function AcceptInvitationPage() {
  const { id } = Route.useParams();
  const { data: session, isPending: isSessionPending } = useSession();

  return (
    <AuthPageShell>
      {isSessionPending ? (
        <Spinner />
      ) : session?.user ? (
        <InvitationCard invitationId={id} userEmail={session.user.email} />
      ) : (
        <SignedOutInvitationCard invitationId={id} />
      )}
    </AuthPageShell>
  );
}

// getInvitation requires a session matching the invited email, so a
// logged-out visitor gets a generic shell — no invitation details are
// exposed pre-auth by design.
function SignedOutInvitationCard({ invitationId }: { invitationId: string }) {
  const redirect = `/accept-invitation/${invitationId}`;

  return (
    <AuthPageCard title="Te invitaron">
      <p className="text-sm text-muted-foreground">
        Te invitaron a unirte a una organización en neslead. Para aceptar,
        inicia sesión con el correo que recibió la invitación o crea una cuenta
        con ese correo.
      </p>
      <div className="space-y-2">
        <Button
          nativeButton={false}
          render={<Link to="/sign-up" search={{ redirect }} />}
          variant="secondary"
          className="w-full"
        >
          Crear cuenta
        </Button>
        <Button
          nativeButton={false}
          render={<Link to="/sign-in" search={{ redirect }} />}
          variant="ghost"
          className="w-full"
        >
          Iniciar sesión
        </Button>
      </div>
    </AuthPageCard>
  );
}

function InvitationCard({
  invitationId,
  userEmail,
}: {
  invitationId: string;
  userEmail: string;
}) {
  const [pendingAction, setPendingAction] = useState<
    "accept" | "decline" | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);

  const invitationQuery = useQuery({
    queryKey: ["invitation", invitationId],
    queryFn: async () => {
      const result = await authClient.organization.getInvitation({
        query: { id: invitationId },
      });
      if (result.error) {
        throw new Error(result.error.message || "Invitación no encontrada");
      }
      return result.data;
    },
    retry: false,
  });

  async function handleAccept() {
    setActionError(null);
    setPendingAction("accept");
    try {
      const accepted = await authClient.organization.acceptInvitation({
        invitationId,
      });
      if (accepted.error) {
        setActionError(
          accepted.error.message || "No pudimos aceptar la invitación.",
        );
        setPendingAction(null);
        return;
      }

      // Accepting updates the session row but not the session cookie cache;
      // setActive refreshes the cookie so the app opens in the joined org
      // immediately instead of after the cache expires. The invitation is
      // already accepted here, so a failed refresh must not report otherwise.
      await authClient.organization
        .setActive({
          organizationId: accepted.data.invitation.organizationId,
        })
        .catch(() => undefined);
      captureClientEvent("team:invitation_accept");
      // Full navigation: every cached query in this tab, and the remembered
      // project, belong to the old workspace.
      clearLastProjectId();
      window.location.assign("/");
    } catch {
      setActionError("No pudimos aceptar la invitación. Intenta de nuevo.");
      setPendingAction(null);
    }
  }

  async function handleDecline() {
    setActionError(null);
    setPendingAction("decline");
    try {
      const result = await authClient.organization.rejectInvitation({
        invitationId,
      });
      if (result.error) {
        setActionError(
          result.error.message || "No pudimos rechazar la invitación.",
        );
        setPendingAction(null);
        return;
      }
      captureClientEvent("team:invitation_decline");
      setDeclined(true);
    } catch {
      setActionError("No pudimos rechazar la invitación. Intenta de nuevo.");
      setPendingAction(null);
    }
  }

  if (invitationQuery.isPending) {
    return (
      <AuthPageCard title="Comprobando la invitación...">
        <div className="flex justify-center py-4">
          <Spinner />
        </div>
      </AuthPageCard>
    );
  }

  if (invitationQuery.isError) {
    return (
      <AuthPageCard title="Invitación no disponible">
        <p className="text-sm text-muted-foreground">
          Esta invitación puede haber vencido, haberse cancelado o ser para un
          correo distinto. Iniciaste sesión como{" "}
          <span className="font-medium" data-ph-mask>
            {userEmail}
          </span>
          .
        </p>
        <p className="text-sm text-muted-foreground">
          Si la invitación se envió a otro correo, cierra sesión y vuelve a
          entrar con ese correo. Si no, pide a tu compañero que envíe una
          invitación nueva.
        </p>
        <div className="space-y-2">
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => {
              // Signs out, then lands on sign-in with a redirect back to this
              // invitation (staying signed in would bounce straight back here).
              signOutAndRedirect();
            }}
          >
            Usar otra cuenta
          </Button>
          <Button
            nativeButton={false}
            render={<Link to="/" />}
            variant="ghost"
            className="w-full"
          >
            Ir al panel
          </Button>
        </div>
      </AuthPageCard>
    );
  }

  if (declined) {
    return (
      <AuthPageCard title="Invitación rechazada">
        <p className="text-sm text-muted-foreground">
          Rechazaste la invitación para unirte a{" "}
          <span className="font-medium">
            {invitationQuery.data.organizationName}
          </span>
          .
        </p>
        <Button
          nativeButton={false}
          render={<Link to="/" />}
          variant="ghost"
          className="w-full"
        >
          Ir al panel
        </Button>
      </AuthPageCard>
    );
  }

  return (
    <AuthPageCard title="Unirse a la organización">
      <p className="text-sm text-muted-foreground">
        <span className="font-medium" data-ph-mask>
          {invitationQuery.data.inviterEmail}
        </span>{" "}
        te invitó a unirte a{" "}
        <span className="font-medium">
          {invitationQuery.data.organizationName}
        </span>{" "}
        en neslead.
      </p>
      {actionError ? (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-2">
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          pending={pendingAction === "accept"}
          disabled={pendingAction !== null}
          onClick={() => void handleAccept()}
        >
          {pendingAction === "accept" ? "Uniéndote..." : "Aceptar invitación"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          pending={pendingAction === "decline"}
          disabled={pendingAction !== null}
          onClick={() => void handleDecline()}
        >
          {pendingAction === "decline" ? "Rechazando..." : "Rechazar"}
        </Button>
      </div>
    </AuthPageCard>
  );
}

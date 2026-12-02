import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Spinner } from "@/client/components/Spinner";
import { Button } from "@/client/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/client/components/ui/card";
import { authClient, signOutAndRedirect, useSession } from "@/lib/auth-client";
import { isEmailVerificationBypassed } from "@/lib/auth-mode";

/**
 * NES: what a signed-in user without an organization sees when signup is by
 * invitation only (the server answers NO_ORGANIZATION). A pending invitation
 * sends them to accept it; without one they have no access.
 */
export function NoOrganizationCard() {
  const { data: session } = useSession();
  // better-auth lists invitations only for a verified email; until then the
  // app guard is on its way to /verify-email.
  const verified =
    session?.user?.emailVerified === true || isEmailVerificationBypassed();
  const invitations = useQuery({
    queryKey: ["user-invitations"],
    queryFn: async () => {
      const result = await authClient.organization.listUserInvitations();
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    enabled: verified,
    retry: false,
  });
  // The list can hold rejected, accepted and expired rows.
  const pending = invitations.data?.find(
    (invitation) =>
      invitation.status === "pending" &&
      new Date(invitation.expiresAt).getTime() > Date.now(),
  );
  const acceptHref = pending ? `/accept-invitation/${pending.id}` : null;

  useEffect(() => {
    if (acceptHref) window.location.replace(acceptHref);
  }, [acceptHref]);

  if (!verified || invitations.isPending) {
    return <Spinner />;
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>
          {acceptHref ? "Tienes una invitación" : "Sin acceso"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-muted-foreground">
        <p>
          {acceptHref
            ? "Te llevamos a la invitación para que la aceptes."
            : "No tienes acceso a neslead. Pide una invitación a tu agencia."}
        </p>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        {acceptHref ? (
          <Button nativeButton={false} render={<a href={acceptHref} />}>
            Ver invitación
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => signOutAndRedirect()}>
            Cerrar sesión
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

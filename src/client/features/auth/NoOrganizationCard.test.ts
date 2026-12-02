import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { AuthErrorCard } from "@/client/components/AuthErrorCard";

vi.mock("@/lib/auth-client", () => ({
  authClient: { organization: { listUserInvitations: vi.fn() } },
  signOutAndRedirect: vi.fn(),
  useSession: () => ({ data: { user: { emailVerified: true } } }),
}));

const day = 24 * 60 * 60 * 1000;

// The NO_ORGANIZATION card the landing page and the route error boundary show,
// rendered with the user's invitations already loaded.
function render(invitations: { status: string; expiresAt: Date }[]) {
  const client = new QueryClient();
  client.setQueryData(
    ["user-invitations"],
    invitations.map((invitation, index) => ({
      id: `inv-${index}`,
      ...invitation,
    })),
  );
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(AuthErrorCard, {
        error: new Error("NO_ORGANIZATION"),
        onRetry: () => {},
        fallback: "generic error",
      }),
    ),
  );
}

describe("a signed-in user without an organization", () => {
  it("is sent to their pending invitation", () => {
    const html = render([
      { status: "rejected", expiresAt: new Date(Date.now() + day) },
      { status: "pending", expiresAt: new Date(Date.now() + day) },
    ]);
    expect(html).toContain('href="/accept-invitation/inv-1"');
  });

  it("is told to ask for an invitation when theirs was rejected or expired", () => {
    const html = render([
      { status: "rejected", expiresAt: new Date(Date.now() + day) },
      { status: "pending", expiresAt: new Date(Date.now() - day) },
    ]);
    expect(html).not.toContain("/accept-invitation/");
    expect(html).toContain("Pide una invitación a tu agencia");
  });
});

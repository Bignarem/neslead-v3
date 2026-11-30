import { afterEach, describe, expect, it, vi } from "vitest";
import { requestAccountDeletion } from "./account-deletion";

const { requestDeletion } = vi.hoisted(() => ({ requestDeletion: vi.fn() }));
vi.mock("@/server/account-deletion/AccountDeletionService", () => ({
  AccountDeletionService: { requestDeletion },
}));
vi.mock("@/serverFunctions/middleware", () => ({
  requireAuthenticatedContext: [],
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => new Request("https://app.example.com"),
}));
// Runs the handler directly with a signed-in context, as the middleware would.
vi.mock("@tanstack/react-start", () => {
  const context = { userId: "user_1", userEmail: "owner@example.com" };
  type Handler = (input: { data: unknown; context: unknown }) => unknown;
  const withHandler = {
    handler:
      (handler: Handler) =>
      ({ data }: { data?: unknown } = {}) =>
        handler({ data, context }),
  };
  return {
    createServerFn: () => ({
      middleware: () => ({ ...withHandler, validator: () => withHandler }),
    }),
  };
});

describe("requestAccountDeletion", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("rejects on hosted unless ACCOUNT_DELETION_ENABLED is true", async () => {
    vi.stubEnv("AUTH_MODE", "hosted");
    const request = () =>
      requestAccountDeletion({ data: { confirmEmail: "owner@example.com" } });

    await expect(request()).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(requestDeletion).not.toHaveBeenCalled();

    vi.stubEnv("ACCOUNT_DELETION_ENABLED", "true");
    await request();
    expect(requestDeletion).toHaveBeenCalledOnce();
  });

  it("rejects outside hosted even with ACCOUNT_DELETION_ENABLED on", async () => {
    vi.stubEnv("AUTH_MODE", "password");
    vi.stubEnv("ACCOUNT_DELETION_ENABLED", "true");

    await expect(
      requestAccountDeletion({ data: { confirmEmail: "owner@example.com" } }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(requestDeletion).not.toHaveBeenCalled();
  });
});

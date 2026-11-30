import { afterEach, describe, expect, it, vi } from "vitest";
import { getStandardErrorMessage } from "@/client/lib/error-messages";

// The messages read the auth mode once, when the module loads, so each mode
// needs a fresh module.
async function messageInMode(mode: string, code: string) {
  vi.stubEnv("AUTH_MODE", mode);
  vi.resetModules();
  const messages = await import("@/client/lib/error-messages");
  return messages.getStandardErrorMessage(new Error(code));
}

afterEach(() => vi.unstubAllEnvs());

describe("getStandardErrorMessage", () => {
  it("maps known error codes to standard copy", () => {
    expect(getStandardErrorMessage(new Error("PAYMENT_REQUIRED"))).toBe(
      "An active hosted subscription is required before you can use this.",
    );
  });

  it("returns custom messages when the error is not a shared code", () => {
    expect(
      getStandardErrorMessage(new Error("Something failed: try again")),
    ).toBe("Something failed: try again");
  });

  it("keeps the provider's key and treg out of the hosted auth failure", async () => {
    const hosted = await messageInMode("hosted", "DATAFORSEO_AUTH_FAILED");
    expect(hosted).toBe(
      "The data service is unavailable right now. Please contact support.",
    );

    const selfHosted = await messageInMode(
      "cloudflare_access",
      "DATAFORSEO_AUTH_FAILED",
    );
    expect(selfHosted).toContain("DATAFORSEO_API_KEY");
    expect(selfHosted).toContain("treg.to");
  });
});

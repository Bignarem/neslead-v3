import { afterEach, describe, expect, it, vi } from "vitest";
import { isBillingActiveOnClient } from "./nes-features";

// nesFeatures reads the build env once, when the module loads, so each value
// needs a fresh module.
async function loadFlags() {
  vi.resetModules();
  return (await import("./nes-features")).nesFeatures;
}

afterEach(() => vi.unstubAllEnvs());

describe("nesFeatures", () => {
  it("keeps the agent and onboarding off unless their variable is exactly true", async () => {
    expect(await loadFlags()).toMatchObject({
      aiAgent: false,
      onboarding: false,
    });

    vi.stubEnv("AI_AGENT_ENABLED", "false");
    vi.stubEnv("ONBOARDING_ENABLED", "false");
    expect(await loadFlags()).toMatchObject({
      aiAgent: false,
      onboarding: false,
    });

    vi.stubEnv("AI_AGENT_ENABLED", "true");
    vi.stubEnv("ONBOARDING_ENABLED", "true");
    expect(await loadFlags()).toMatchObject({
      aiAgent: true,
      onboarding: true,
    });
  });
});

describe("isBillingActiveOnClient", () => {
  it("is on only in hosted mode with Autumn billing", () => {
    vi.stubEnv("AUTH_MODE", "hosted");
    expect(isBillingActiveOnClient()).toBe(false);

    vi.stubEnv("BILLING_PROVIDER", "autumn");
    expect(isBillingActiveOnClient()).toBe(true);

    vi.stubEnv("AUTH_MODE", "password");
    expect(isBillingActiveOnClient()).toBe(false);
  });
});

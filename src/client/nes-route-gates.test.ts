import { isNotFound } from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route as billing } from "@/routes/_app/billing";
import { Route as fixPayment } from "@/routes/_app/billing_.fix-payment";
import { Route as dataforseoHelp } from "@/routes/_app/help/dataforseo-api-key";
import { Route as openrouterHelp } from "@/routes/_app/help/openrouter-api-key";
import { Route as subscribe } from "@/routes/_authenticated.subscribe";

// The route modules reach server functions whose graph imports Worker bindings.
vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: () => undefined }));

// These gates read only the build env, so they run without router context.
function gate(route: { options: { beforeLoad?: unknown } }) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the gates above take no arguments
  const beforeLoad = route.options.beforeLoad as () => void;
  try {
    beforeLoad();
    return "open";
  } catch (error) {
    if (isNotFound(error)) return "404";
    throw error;
  }
}

afterEach(() => vi.unstubAllEnvs());

describe("neslead route gates in hosted mode", () => {
  it("404s the billing pages unless Autumn billing is on", () => {
    vi.stubEnv("AUTH_MODE", "hosted");
    for (const route of [billing, fixPayment, subscribe])
      expect(gate(route)).toBe("404");

    vi.stubEnv("BILLING_PROVIDER", "autumn");
    for (const route of [billing, fixPayment, subscribe])
      expect(gate(route)).toBe("open");
  });

  it("404s the operator's API key help, which self-hosted installs keep", () => {
    vi.stubEnv("AUTH_MODE", "hosted");
    for (const route of [dataforseoHelp, openrouterHelp])
      expect(gate(route)).toBe("404");

    vi.stubEnv("AUTH_MODE", "password");
    for (const route of [dataforseoHelp, openrouterHelp])
      expect(gate(route)).toBe("open");
  });
});

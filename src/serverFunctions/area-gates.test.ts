import type * as ReactStart from "@tanstack/react-start";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as aiSearch from "./ai-search";
import * as aiVisibility from "./ai-visibility";
import * as billing from "./billing";
import * as embeds from "./embeds";
import * as googleMaps from "./google-maps";
import * as localSeo from "./local-seo";
import * as reportTemplates from "./reportTemplates";
import * as reports from "./reports";

vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: () => undefined }));

// Each server function runs its own middleware chain (the real middleware from
// ./middleware and the files above), then its handler, for a signed-in member
// of a project, as the global ensureUser middleware would leave it.
vi.mock("@tanstack/react-start", async (importOriginal) => {
  type Next = (result?: { context?: object }) => Promise<unknown>;
  type Step = (args: { next: Next; context: object }) => Promise<unknown>;
  type Handler = (args: { data: unknown; context: object }) => unknown;
  const signedIn = {
    userId: "user_1",
    userEmail: "owner@example.com",
    emailVerified: true,
    organizationId: "org_1",
    role: "owner",
    project: { id: "project_1" },
  };
  const run = (steps: Step[], handler: Handler, data: unknown) => {
    const step = (index: number, context: object): Promise<unknown> =>
      index === steps.length
        ? Promise.resolve(handler({ data, context }))
        : steps[index]({
            context,
            next: (result) =>
              step(index + 1, { ...context, ...result?.context }),
          });
    return step(0, signedIn);
  };
  const builder = (steps: Step[]) => ({
    middleware: (list: Step[]) => builder(list),
    validator: () => builder(steps),
    handler:
      (handler: Handler) =>
      ({ data }: { data?: unknown } = {}) =>
        run(steps, handler, data),
  });
  return {
    ...(await importOriginal<typeof ReactStart>()),
    createServerFn: () => builder([]),
    createMiddleware: () => ({ server: (step: Step) => step }),
  };
});

// The mock above gives every server function this shape; their real types
// differ by input.
const asCall = (fn: unknown) =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
  fn as (input: { data: unknown }) => Promise<unknown>;

const { getBillingAccount, ...billingCalls } = billing;
const gatedAreas = {
  AI_VISIBILITY_ENABLED: { ...aiVisibility, ...aiSearch },
  LOCAL_SEO_ENABLED: { ...localSeo, ...googleMaps },
  REPORTS_ENABLED: { ...reports, ...reportTemplates, ...embeds },
  // isBillingActive(): hosted with BILLING_PROVIDER=autumn.
  BILLING_PROVIDER: billingCalls,
};

describe("server functions of an area that is switched off", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(Object.entries(gatedAreas))(
    "answer NOT_FOUND while %s is off",
    async (_flag, calls) => {
      vi.stubEnv("AUTH_MODE", "hosted");
      for (const [name, call] of Object.entries(calls)) {
        if (typeof call !== "function") continue;
        await expect(
          asCall(call)({ data: { projectId: "project_1" } }),
          name,
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
      }
    },
  );

  it("keeps the unmetered billing account readable, as the whole app reads it", async () => {
    vi.stubEnv("AUTH_MODE", "hosted");
    await expect(getBillingAccount()).resolves.toMatchObject({
      metered: false,
    });
  });
});

import { isNotFound } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onboardingAnswersQueryOptions } from "@/client/features/onboarding/onboardingModel";
import { getProjectNavGroups } from "@/client/navigation/items";
import { queryClient } from "@/client/tanstack-db";
import type * as NesFeatures from "@/shared/nes-features";
import { Route as ai } from "@/routes/_app/ai";
import { Route as billing } from "@/routes/_app/billing";
import { Route as fixPayment } from "@/routes/_app/billing_.fix-payment";
import { Route as dataforseoHelp } from "@/routes/_app/help/dataforseo-api-key";
import { Route as openrouterHelp } from "@/routes/_app/help/openrouter-api-key";
import { Route as aiVisibility } from "@/routes/_app/p/$projectId/ai-visibility";
import { Route as brandLookup } from "@/routes/_app/p/$projectId/brand-lookup";
import { Route as projectContext } from "@/routes/_app/p/$projectId/context";
import { Route as localSeo } from "@/routes/_app/p/$projectId/local-seo";
import { Route as promptExplorer } from "@/routes/_app/p/$projectId/prompt-explorer";
import { Route as report } from "@/routes/_app/p/$projectId/reports/$reportId";
import { Route as reports } from "@/routes/_app/p/$projectId/reports/index";
import { Route as reportTemplates } from "@/routes/_app/p/$projectId/reports/templates";
import { Route as sam } from "@/routes/_app/p/$projectId/sam";
import { Route as onboarding } from "@/routes/_authenticated.onboarding.index";
import { Route as subscribe } from "@/routes/_authenticated.subscribe";
import { Route as connect } from "@/routes/connect";
import { Route as stripeProjectsLogin } from "@/routes/stripe-projects.login";

// The route modules reach server functions whose graph imports Worker bindings.
vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: () => undefined }));

// nesFeatures reads the build env once, when the module loads, so the flags
// are swapped here; isBillingActiveOnClient stays real and reads the env.
const { allOff, flags } = vi.hoisted(() => {
  const off = {
    aiVisibility: false,
    localSeo: false,
    reports: false,
    accountDeletion: false,
    aiAgent: false,
    onboarding: false,
  };
  return { allOff: off, flags: { ...off } };
});
vi.mock("@/shared/nes-features", async (importOriginal) => ({
  ...(await importOriginal<typeof NesFeatures>()),
  nesFeatures: flags,
}));

// These gates read only the build env and the flags, so they run without
// router context.
async function gate(route: { options: { beforeLoad?: unknown } }) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the gates above take no arguments
  const beforeLoad = route.options.beforeLoad as () => unknown;
  try {
    await beforeLoad();
    return "open";
  } catch (error) {
    if (isNotFound(error)) return "404";
    throw error;
  }
}

beforeEach(() => {
  Object.assign(flags, allOff);
});

afterEach(() => vi.unstubAllEnvs());

describe("neslead route gates in hosted mode", () => {
  it("404s the billing pages unless Autumn billing is on", async () => {
    vi.stubEnv("AUTH_MODE", "hosted");
    for (const route of [billing, fixPayment, subscribe, stripeProjectsLogin])
      expect(await gate(route)).toBe("404");

    vi.stubEnv("BILLING_PROVIDER", "autumn");
    for (const route of [billing, fixPayment, subscribe, stripeProjectsLogin])
      expect(await gate(route)).toBe("open");
  });

  it("404s the operator's API key help, which self-hosted installs keep", async () => {
    vi.stubEnv("AUTH_MODE", "hosted");
    for (const route of [dataforseoHelp, openrouterHelp])
      expect(await gate(route)).toBe("404");

    vi.stubEnv("AUTH_MODE", "password");
    for (const route of [dataforseoHelp, openrouterHelp])
      expect(await gate(route)).toBe("open");
  });

  it("404s the agent pages unless the agent is on", async () => {
    for (const route of [ai, sam, connect, projectContext])
      expect(await gate(route)).toBe("404");

    flags.aiAgent = true;
    for (const route of [ai, sam, connect, projectContext])
      expect(await gate(route)).toBe("open");
  });

  it.each([
    ["aiVisibility", [aiVisibility, promptExplorer, brandLookup]],
    ["localSeo", [localSeo]],
    ["reports", [reports, report, reportTemplates]],
  ] as const)("404s the %s pages unless it is on", async (flag, routes) => {
    for (const route of routes) expect(await gate(route)).toBe("404");

    flags[flag] = true;
    for (const route of routes) expect(await gate(route)).toBe("open");
  });

  it("404s the onboarding wizard unless onboarding is on", async () => {
    expect(await gate(onboarding)).toBe("404");

    flags.onboarding = true;
    queryClient.setQueryData(onboardingAnswersQueryOptions().queryKey, {
      completedAt: null,
      gscNudgeDismissedAt: null,
      userCreatedAt: null,
      answers: {
        interestedFeatures: [],
        workFor: null,
        clientWebsiteCount: null,
        foundVia: null,
      },
    });
    expect(await gate(onboarding)).toBe("open");
  });
});

describe("project navigation", () => {
  const paths = () =>
    getProjectNavGroups("project_1").flatMap((group) =>
      group.items.map((item) => item.to),
    );
  const flagged = [
    "/p/$projectId/ai-visibility",
    "/p/$projectId/local-seo",
    "/p/$projectId/reports",
    "/p/$projectId/context",
  ];

  it("leaves out the switched-off areas", () => {
    for (const path of flagged) expect(paths()).not.toContain(path);

    Object.assign(flags, {
      aiVisibility: true,
      localSeo: true,
      reports: true,
      aiAgent: true,
    });
    for (const path of flagged) expect(paths()).toContain(path);
  });
});

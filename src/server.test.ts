import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "./server";

const mocks = vi.hoisted(() => ({
  app: vi.fn(),
  oauthFetch: vi.fn(),
  routeAgentRequest: vi.fn(),
  aiVisibilityDownload: vi.fn(),
  scheduledAiVisibility: vi.fn(),
  runDueDeletions: vi.fn(),
  autumnWebhook: vi.fn(),
  stripeProjects: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: () => undefined }));
vi.mock("@tanstack/react-start/server", () => ({
  createStartHandler: () => mocks.app,
  defaultStreamHandler: {},
}));
vi.mock("agents", () => ({ routeAgentRequest: mocks.routeAgentRequest }));
vi.mock("@/server/mcp/oauth-provider", () => ({
  createOpenSeoOAuthProvider: () => ({
    fetch: mocks.oauthFetch,
    purgeExpiredData: async () => ({}),
  }),
}));
vi.mock("@/server/billing/autumn-webhook", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  handleAutumnWebhookRequest: mocks.autumnWebhook,
}));
vi.mock("@/server/stripe-projects/handler", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  handleStripeProjectsRequest: mocks.stripeProjects,
}));
// Worker classes the entry re-exports; their runtimes don't load in Node.
vi.mock("./server/workflows/RankCheckWorkflow", () => ({
  RankCheckWorkflow: {},
}));
vi.mock("./server/workflows/AiVisibilityWorkflow", () => ({
  AiVisibilityWorkflow: {},
}));
vi.mock("./server/workflows/LocalRankWorkflow", () => ({
  LocalRankWorkflow: {},
}));
vi.mock("./server/features/sam/SamChatAgent", () => ({
  SamChatAgent: {},
}));
vi.mock("@/server/features/ai-visibility/services/aiVisibilityExport", () => ({
  handleAiVisibilityDownload: mocks.aiVisibilityDownload,
}));
vi.mock("@/server/lib/self-host-telemetry", () => ({
  maybeSendSelfHostHeartbeat: async () => undefined,
}));
// The crons' other jobs.
vi.mock("@/db", () => ({ withPgClient: (run: () => unknown) => run() }));
vi.mock("@/server/features/audit/services/auditReconciler", () => ({
  reconcileStaleAudits: async () => undefined,
}));
vi.mock("@/server/features/rank-tracking/services/scheduledRankChecks", () => ({
  runScheduledRankChecks: async () => undefined,
}));
vi.mock("@/server/features/audit/services/firstAuditEmails", () => ({
  sendFirstAuditEmails: async () => undefined,
}));
vi.mock("@/server/referrals/dub", () => ({
  sweepDubReferredOrganizations: async () => undefined,
}));
vi.mock("@/server/features/google/googleDataRetention", () => ({
  purgeUnusedGoogleData: async () => ({}),
}));
vi.mock(
  "@/server/features/ai-visibility/services/scheduledAiVisibility",
  () => ({ runScheduledAiVisibility: mocks.scheduledAiVisibility }),
);
vi.mock("@/server/account-deletion/AccountDeletionService", () => ({
  AccountDeletionService: { runDueDeletions: mocks.runDueDeletions },
}));

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the entry reads only AUTH_MODE from the bindings here
const env = { AUTH_MODE: "hosted" } as Env;
const ctx: ExecutionContext = {
  waitUntil: () => {},
  passThroughOnException: () => {},
  props: {},
};
const get = (path: string) =>
  worker.fetch(new Request(`https://app.example.com${path}`), env, ctx);
const tick = (cron: string) =>
  worker.scheduled({ cron, scheduledTime: 0, noRetry: () => {} }, env, ctx);

beforeEach(() => {
  for (const handler of [
    mocks.app,
    mocks.oauthFetch,
    mocks.routeAgentRequest,
    mocks.aiVisibilityDownload,
    mocks.autumnWebhook,
    mocks.stripeProjects,
  ])
    handler.mockImplementation(async () => new Response("served"));
});
afterEach(() => vi.unstubAllEnvs());

describe("worker entry with the neslead areas off", () => {
  it("answers 404 before any handler runs", async () => {
    for (const path of [
      "/mcp",
      "/agents/sam-chat-agent/x",
      "/s/x",
      "/api/local-seo/maps/p/1/0/0",
      "/api/ai-visibility/download",
    ])
      expect((await get(path)).status, path).toBe(404);
    expect(mocks.oauthFetch).not.toHaveBeenCalled();
    expect(mocks.routeAgentRequest).not.toHaveBeenCalled();
    expect(mocks.aiVisibilityDownload).not.toHaveBeenCalled();

    vi.stubEnv("REPORTS_ENABLED", "true");
    expect((await get("/s/x")).status).toBe(200);
  });

  it("answers 404 on the billing APIs unless Autumn billing is on", async () => {
    const paths = [
      "/api/autumn",
      "/api/autumn/getOrCreateCustomer",
      "/api/autumn/webhook",
      "/api/stripe-projects/provision",
    ];
    // Hosted, so only BILLING_PROVIDER keeps these closed.
    vi.stubEnv("AUTH_MODE", "hosted");
    for (const path of paths) expect((await get(path)).status, path).toBe(404);
    expect(mocks.app).not.toHaveBeenCalled();
    expect(mocks.autumnWebhook).not.toHaveBeenCalled();
    expect(mocks.stripeProjects).not.toHaveBeenCalled();

    vi.stubEnv("BILLING_PROVIDER", "autumn");
    for (const path of paths) expect((await get(path)).status, path).toBe(200);
    expect(mocks.autumnWebhook).toHaveBeenCalledOnce();
    expect(mocks.stripeProjects).toHaveBeenCalledOnce();
  });

  it("skips scheduled AI visibility and account deletions", async () => {
    await tick("*/5 * * * *");
    await tick("17 3 * * *");
    expect(mocks.scheduledAiVisibility).not.toHaveBeenCalled();
    expect(mocks.runDueDeletions).not.toHaveBeenCalled();

    vi.stubEnv("AI_VISIBILITY_ENABLED", "true");
    vi.stubEnv("ACCOUNT_DELETION_ENABLED", "true");
    await tick("*/5 * * * *");
    await tick("17 3 * * *");
    expect(mocks.scheduledAiVisibility).toHaveBeenCalledOnce();
    expect(mocks.runDueDeletions).toHaveBeenCalledOnce();
  });
});

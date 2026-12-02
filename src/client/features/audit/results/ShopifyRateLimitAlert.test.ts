import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuditResultsData } from "@/client/features/audit/results/types";
import { ShopifyRateLimitAlert } from "./ShopifyRateLimitAlert";

vi.mock("@/client/features/audit/shared", () => ({
  useAuditCapabilities: () => ({
    isPending: false,
    data: { canRenderJavaScript: true },
  }),
}));
vi.mock("@/client/features/audit/results/useRerunAudit", () => ({
  useRerunAudit: () => ({ isPending: false, mutate: vi.fn() }),
}));

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the alert reads only these fields
const audit = {
  status: "completed",
  config: { renderJavaScript: false, maxPages: 500 },
} as unknown as AuditResultsData["audit"];

const render = () =>
  renderToStaticMarkup(
    createElement(ShopifyRateLimitAlert, {
      projectId: "project_1",
      audit,
      rateLimitedCount: 3,
    }),
  );

beforeEach(() => vi.stubEnv("AUTH_MODE", "hosted"));
afterEach(() => vi.unstubAllEnvs());

// NES: with BILLING_PROVIDER=none nothing is charged, so no price shows.
describe("ShopifyRateLimitAlert in hosted mode", () => {
  it("prices the rendered re-run only while billing is on", () => {
    expect(render()).toContain("Re-run with Render JavaScript");
    expect(render()).not.toContain("Costs up to");

    vi.stubEnv("BILLING_PROVIDER", "autumn");
    expect(render()).toContain("Costs up to");
  });
});

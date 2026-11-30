import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOptionalEnvValue: vi.fn(),
  isHostedServerAuthMode: vi.fn(),
}));
vi.mock("@/server/lib/runtime-env", () => ({
  getOptionalEnvValue: mocks.getOptionalEnvValue,
  isHostedServerAuthMode: mocks.isHostedServerAuthMode,
}));

import {
  getBillingProvider,
  isBillingActive,
} from "@/server/lib/billing-provider";

describe("getBillingProvider", () => {
  it("defaults to none when unset", async () => {
    mocks.getOptionalEnvValue.mockResolvedValue(undefined);
    expect(await getBillingProvider()).toBe("none");
  });
  it("returns autumn when set", async () => {
    mocks.getOptionalEnvValue.mockResolvedValue("autumn");
    expect(await getBillingProvider()).toBe("autumn");
  });
  it("rejects unknown values", async () => {
    mocks.getOptionalEnvValue.mockResolvedValue("stripe");
    await expect(getBillingProvider()).rejects.toThrow(/BILLING_PROVIDER/);
  });
});

describe("isBillingActive", () => {
  it.each([
    [true, "autumn", true],
    [true, undefined, false],
    [false, "autumn", false],
  ])("hosted=%s provider=%s -> %s", async (hosted, provider, expected) => {
    mocks.isHostedServerAuthMode.mockResolvedValue(hosted);
    mocks.getOptionalEnvValue.mockResolvedValue(provider);
    expect(await isBillingActive()).toBe(expected);
  });
});

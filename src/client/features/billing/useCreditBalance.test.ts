import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { billingAccountQueryOptions } from "./billingAccountQuery";
import { useCreditBalance } from "./useCreditBalance";

// An account with no credits left, as the billing query returns it.
function balanceOf(metered: boolean) {
  const client = new QueryClient();
  client.setQueryData(billingAccountQueryOptions().queryKey, {
    planStatus: "paid",
    metered,
    paidPlanId: null,
    paidPlanName: null,
    monthlyCreditsUsd: 0,
    monthlyRemainingUsd: 0,
    topUpRemainingUsd: 0,
    hasManagedAccess: false,
    isPastDue: false,
    monthlyRefillsAt: null,
    invoiceEmailsEnabled: false,
    autoReload: null,
    autoReloadPrimesOnEnable: false,
  });
  let balance: ReturnType<typeof useCreditBalance> | undefined;
  function Probe() {
    balance = useCreditBalance();
    return null;
  }
  renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(Probe)),
  );
  return balance;
}

describe("useCreditBalance", () => {
  it("never runs out or runs low on an unmetered account (billing off)", () => {
    expect(balanceOf(false)).toMatchObject({
      isOutOfCredits: false,
      isLowCredits: false,
    });
    expect(balanceOf(true)).toMatchObject({ isOutOfCredits: true });
  });
});

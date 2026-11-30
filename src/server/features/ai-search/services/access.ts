import { customerHasPaidPlan } from "@/server/billing/subscription";
import { AppError } from "@/server/lib/errors";
import { isBillingActive } from "@/server/lib/billing-provider";

/** Prompt tracking only needs credits; the costlier AI searches need the plan. */
export async function assertPaidAiSearchPlan(
  organizationId: string,
  feature: string,
) {
  if (!(await isBillingActive())) return;
  if (await customerHasPaidPlan(organizationId)) return;
  throw new AppError(
    "PAYMENT_REQUIRED",
    `Upgrade to the paid plan to use ${feature}`,
  );
}

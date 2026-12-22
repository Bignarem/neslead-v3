import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isBillingActive } from "@/server/lib/billing-provider";
import { getLoginLinkAccount } from "@/server/stripe-projects/service";

// Public: the visitor isn't signed in yet. The token is the credential. Only
// while billing is active (hosted with Autumn): neslead runs BILLING_PROVIDER=none.
export const getStripeProjectsLoginAccount = createServerFn({ method: "GET" })
  .validator(z.object({ token: z.string().min(1) }))
  .handler(async ({ data }) =>
    (await isBillingActive()) ? getLoginLinkAccount(data.token) : null,
  );

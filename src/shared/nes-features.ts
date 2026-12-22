/**
 * Client side of src/server/lib/nes-features.ts: the upstream areas neslead
 * switches off without deleting them. Each is off unless its variable is
 * exactly "true" (exposed to the build through envPrefix in vite.config.ts).
 */
import { isHostedClientAuthMode } from "@/lib/auth-mode";

const on = (value: string | undefined) => value === "true";

export const nesFeatures = {
  aiVisibility: on(import.meta.env.AI_VISIBILITY_ENABLED),
  localSeo: on(import.meta.env.LOCAL_SEO_ENABLED),
  reports: on(import.meta.env.REPORTS_ENABLED),
  accountDeletion: on(import.meta.env.ACCOUNT_DELETION_ENABLED),
  aiAgent: on(import.meta.env.AI_AGENT_ENABLED),
  onboarding: on(import.meta.env.ONBOARDING_ENABLED),
};

/** Client side of isBillingActive() (src/server/lib/billing-provider.ts). */
export function isBillingActiveOnClient() {
  return (
    isHostedClientAuthMode() && import.meta.env.BILLING_PROVIDER === "autumn"
  );
}

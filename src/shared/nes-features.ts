/**
 * Client side of src/server/lib/nes-features.ts: the upstream areas neslead
 * switches off without deleting them. Each is off unless its variable is
 * exactly "true" (exposed to the build through envPrefix in vite.config.ts).
 */
const on = (value: string | undefined) => value === "true";

export const nesFeatures = {
  aiVisibility: on(import.meta.env.AI_VISIBILITY_ENABLED),
  localSeo: on(import.meta.env.LOCAL_SEO_ENABLED),
  reports: on(import.meta.env.REPORTS_ENABLED),
  accountDeletion: on(import.meta.env.ACCOUNT_DELETION_ENABLED),
  // Upstream's agent flag keeps its own rule: on unless exactly "false".
  aiAgent: import.meta.env.AI_AGENT_ENABLED !== "false",
};

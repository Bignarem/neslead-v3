import { OAUTH_AUTHORIZE_PATH } from "@/lib/auth-redirect";
import { isBillingActive } from "@/server/lib/billing-provider";
import { AppError } from "@/server/lib/errors";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";

/**
 * Upstream areas neslead switches off without deleting them (see
 * docs/nes/deuda-tecnica.md). Off unless the value is exactly "true": a
 * missing variable never exposes an area. The client reads the same names
 * from src/shared/nes-features.ts.
 */
export type NesFeatureFlag =
  | "AI_VISIBILITY_ENABLED"
  | "LOCAL_SEO_ENABLED"
  | "REPORTS_ENABLED"
  | "ACCOUNT_DELETION_ENABLED"
  | "AI_AGENT_ENABLED";

export async function isNesFeatureEnabled(flag: NesFeatureFlag) {
  return (await getOptionalEnvValue(flag)) === "true";
}

export async function requireNesFeature(flag: NesFeatureFlag) {
  if (!(await isNesFeatureEnabled(flag))) throw new AppError("NOT_FOUND");
}

// Prefixes end in "/" so "/s/" never matches "/settings" or "/sign-in".
const FLAGGED_PREFIXES: [string, NesFeatureFlag][] = [
  ["/s/", "REPORTS_ENABLED"],
  ["/e/", "REPORTS_ENABLED"],
  ["/r/", "REPORTS_ENABLED"],
  ["/report-map/", "REPORTS_ENABLED"],
  ["/api/local-seo/", "LOCAL_SEO_ENABLED"],
  ["/api/ai-visibility/", "AI_VISIBILITY_ENABLED"],
];

// The MCP endpoint, its OAuth provider (src/server/mcp/oauth-provider.ts) and
// the SAM chat socket.
const AGENT_PATHS = new Set([
  "/mcp",
  OAUTH_AUTHORIZE_PATH,
  "/api/auth/oauth2/token",
  "/api/auth/oauth2/register",
  "/api/oauth/guest",
  "/api/oauth/consent",
]);
const AGENT_PREFIXES = ["/mcp/", "/agents/", "/.well-known/oauth-"];

// Autumn (its browser API and webhook) and Stripe Projects only serve billing.
// The bare "/api/autumn" also reaches the /api/autumn/$ splat route.
const BILLING_PREFIXES = ["/api/autumn/", "/api/stripe-projects/"];
const isUnder = (pathname: string, prefix: string) =>
  pathname.startsWith(prefix) || pathname === prefix.slice(0, -1);

// The router matches without case and decodes the path, so the guard
// compares the same form: "/S/tok", "//s/tok" and "/%73/tok" all reach /s/.
function normalizePath(pathname: string) {
  let path = pathname;
  try {
    path = decodeURI(pathname);
  } catch {
    // A malformed escape cannot match a route either; compare it raw.
  }
  return path.toLowerCase().replace(/\/{2,}/g, "/");
}

async function isPathDisabled(rawPathname: string) {
  const pathname = normalizePath(rawPathname);
  for (const [prefix, flag] of FLAGGED_PREFIXES) {
    if (pathname.startsWith(prefix)) return !(await isNesFeatureEnabled(flag));
  }
  if (
    AGENT_PATHS.has(pathname) ||
    AGENT_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return !(await isNesFeatureEnabled("AI_AGENT_ENABLED"));
  }
  if (BILLING_PREFIXES.some((prefix) => isUnder(pathname, prefix))) {
    return !(await isBillingActive());
  }
  return false;
}

/** A 404 for a server route whose area is switched off, else null. */
export async function nesDisabledPathResponse(
  pathname: string,
): Promise<Response | null> {
  return (await isPathDisabled(pathname))
    ? new Response("Not found", { status: 404 })
    : null;
}

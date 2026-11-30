import type * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onboardingAnswersQueryOptions } from "./onboardingModel";
import { useOnboardingRedirect } from "./useOnboardingRedirect";

const { flags, navigate } = vi.hoisted(() => ({
  flags: { onboarding: false },
  navigate: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: () => undefined }));
vi.mock("@/shared/nes-features", () => ({ nesFeatures: flags }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { id: "user_1", emailVerified: true } } }),
}));
// There is no DOM to mount into (the suite runs in node), so the static render
// runs the redirect effect inline instead of after commit.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof React>()),
  useEffect: (effect: () => void) => effect(),
}));

// A hosted user with a verified email who never finished onboarding, in a
// browser with no remembered project: the case _app/route.tsx spins on.
function renderNewHostedUser() {
  const client = new QueryClient();
  client.setQueryData(onboardingAnswersQueryOptions().queryKey, {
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
  let canRender: boolean | undefined;
  function Probe() {
    canRender = useOnboardingRedirect();
    return null;
  }
  renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(Probe)),
  );
  return canRender;
}

beforeEach(() => {
  vi.stubEnv("AUTH_MODE", "hosted");
  vi.stubGlobal("window", {
    location: { pathname: "/", href: "https://app.example.com/" },
  });
  flags.onboarding = false;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("useOnboardingRedirect", () => {
  it("lets the app render and stays off /onboarding while onboarding is off", () => {
    expect(renderNewHostedUser()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("holds the app and sends an unfinished user to /onboarding while it is on", () => {
    flags.onboarding = true;
    expect(renderNewHostedUser()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({ to: "/onboarding" }),
    );
  });
});

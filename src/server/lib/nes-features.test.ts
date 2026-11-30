import { afterEach, describe, expect, it, vi } from "vitest";
import { nesDisabledPathResponse } from "./nes-features";

const statusFor = async (pathname: string) =>
  (await nesDisabledPathResponse(pathname))?.status ?? "pass";

describe("nesDisabledPathResponse", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("answers 404 on the public report routes unless REPORTS_ENABLED is true", async () => {
    for (const path of [
      "/s/tok",
      "/e/tok/data",
      "/r/rep",
      "/report-map/g/1/0/0",
    ])
      expect(await statusFor(path)).toBe(404);
    vi.stubEnv("REPORTS_ENABLED", "true");
    expect(await statusFor("/s/tok")).toBe("pass");
  });

  it("answers 404 on the local SEO map tiles unless LOCAL_SEO_ENABLED is true", async () => {
    const tile = "/api/local-seo/maps/p/1/0/0";
    expect(await statusFor(tile)).toBe(404);
    vi.stubEnv("LOCAL_SEO_ENABLED", "true");
    expect(await statusFor(tile)).toBe("pass");
  });

  it("answers 404 on the AI visibility download unless AI_VISIBILITY_ENABLED is true", async () => {
    const download = "/api/ai-visibility/download";
    expect(await statusFor(download)).toBe(404);
    vi.stubEnv("AI_VISIBILITY_ENABLED", "true");
    expect(await statusFor(download)).toBe("pass");
  });

  it("answers 404 on MCP and its OAuth endpoints only when AI_AGENT_ENABLED is false", async () => {
    const paths = ["/mcp", "/api/auth/oauth2/token", "/api/oauth/guest"];
    for (const path of paths) expect(await statusFor(path)).toBe("pass");
    vi.stubEnv("AI_AGENT_ENABLED", "false");
    for (const path of paths) expect(await statusFor(path)).toBe(404);
  });

  it("matches the paths the router would match, whatever their case, slashes or escapes", async () => {
    for (const path of [
      "/S/tok",
      "//s/tok",
      "/%73/tok",
      "/API/Local-SEO/maps/p/1/0/0",
    ])
      expect(await statusFor(path)).toBe(404);
  });

  it("leaves routes that only share a first letter alone", async () => {
    vi.stubEnv("AI_AGENT_ENABLED", "false");
    for (const path of [
      "/settings",
      "/sign-in",
      "/reset-password",
      "/api/auth/sign-in/email",
    ])
      expect(await statusFor(path)).toBe("pass");
  });
});

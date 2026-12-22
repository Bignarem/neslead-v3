import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// NES: the widget renders only inside a browser effect and the suite has no
// DOM, so the option is read from the source.
describe("TurnstileWidget", () => {
  it("asks Turnstile for its Spanish copy", () => {
    const source = readFileSync(
      "src/client/features/auth/TurnstileWidget.tsx",
      "utf8",
    );
    expect(source).toMatch(/turnstile\.render\([^)]*language: "es",/s);
  });
});

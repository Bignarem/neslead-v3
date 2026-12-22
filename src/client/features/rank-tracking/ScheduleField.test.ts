import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScheduleField } from "./ScheduleField";
import { localScheduleTimeFrom } from "./scheduleTime";

const render = () =>
  renderToStaticMarkup(
    createElement(ScheduleField, {
      schedule: "daily",
      onScheduleChange: vi.fn(),
      scheduleTime: localScheduleTimeFrom(new Date()),
      onScheduleTimeChange: vi.fn(),
    }),
  );

beforeEach(() => vi.stubEnv("AUTH_MODE", "hosted"));
afterEach(() => vi.unstubAllEnvs());

// NES: with BILLING_PROVIDER=none nothing is charged, so no credit warning.
describe("ScheduleField in hosted mode", () => {
  it("warns about daily credits only while billing is on", () => {
    expect(render()).not.toContain("credits");

    vi.stubEnv("BILLING_PROVIDER", "autumn");
    expect(render()).toContain("Daily checks use 7x more credits");
  });
});

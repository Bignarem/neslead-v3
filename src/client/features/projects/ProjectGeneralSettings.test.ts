import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type * as ReactQuery from "@tanstack/react-query";
import type * as Router from "@tanstack/react-router";
import type * as NesFeatures from "@/shared/nes-features";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { aiTrackerQueryOptions } from "@/client/features/ai-visibility/shared";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { ProjectGeneralSettings } from "./ProjectGeneralSettings";

const { flags, queries, Passthrough } = vi.hoisted(() => ({
  flags: { aiVisibility: false },
  queries: [] as { queryKey: readonly unknown[]; enabled?: unknown }[],
  Passthrough: ({ children }: { children?: ReactNode }) => children,
}));

vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: () => undefined }));
vi.mock("@/shared/nes-features", async (importOriginal) => ({
  ...(await importOriginal<typeof NesFeatures>()),
  nesFeatures: flags,
}));
// A static render never fetches, so the tracker query's options are what
// tell whether the page would ask for the tracker.
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactQuery>();
  return {
    ...actual,
    useQuery: (...args: Parameters<typeof actual.useQuery>) => {
      queries.push(args[0]);
      return actual.useQuery(...args);
    },
  };
});
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useNavigate: () => vi.fn(),
}));
// The form as it is after the user typed a new name: a rename that would
// change what AI visibility tracks.
vi.mock("@/client/components/form/useAppForm", () => {
  const state = { values: { name: "Acme Store" }, isDefaultValue: false };
  const field = { state: { value: {} }, TextField: () => null };
  return {
    useAppForm: () => ({
      AppForm: Passthrough,
      Form: Passthrough,
      AppField: ({ children }: { children: (f: unknown) => ReactNode }) =>
        children(field),
      Field: () => null,
      Subscribe: ({
        selector,
        children,
      }: {
        selector: (s: typeof state) => unknown;
        children: (value: unknown) => ReactNode;
      }) => children(selector(state)),
      SubmitButton: () => null,
    }),
  };
});

function trackerQueryEnabled() {
  queries.length = 0;
  const client = new QueryClient();
  client.setQueryData(projectsQueryOptions().queryKey, [
    {
      id: "project_1",
      name: "Acme",
      brandName: null,
      domain: null,
      locationCode: 2840,
      languageCode: "en",
      createdAt: "2026-11-30T00:00:00.000Z",
    },
  ]);
  renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(ProjectGeneralSettings, { projectId: "project_1" }),
    ),
  );
  const trackerKey = JSON.stringify(
    aiTrackerQueryOptions("project_1").queryKey,
  );
  return queries.find(
    (options) => JSON.stringify(options.queryKey) === trackerKey,
  )?.enabled;
}

beforeEach(() => {
  flags.aiVisibility = false;
});

describe("ProjectGeneralSettings rename note", () => {
  it("does not ask for the AI visibility tracker while AI visibility is off", () => {
    expect(trackerQueryEnabled()).toBe(false);

    flags.aiVisibility = true;
    expect(trackerQueryEnabled()).toBe(true);
  });
});

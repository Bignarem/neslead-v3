import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Sidebar } from "@/client/components/Sidebar";
import { SidebarProvider } from "@/client/components/ui/sidebar";
import { Route as integrations } from "@/routes/_app/p/$projectId/settings/integrations";
import { Route as settings } from "@/routes/_app/settings/index";
import type * as NesFeatures from "@/shared/nes-features";
import type * as Router from "@tanstack/react-router";

vi.mock("cloudflare:workers", () => ({ env: {}, waitUntil: () => undefined }));

// nesFeatures reads the build env once, when the module loads, so the flags
// are swapped here; isBillingActiveOnClient stays real and reads the env.
const { flags, Passthrough } = vi.hoisted(() => ({
  flags: { accountDeletion: false, aiAgent: false, reports: false },
  Passthrough: ({ children }: { children?: ReactNode }) => children,
}));
vi.mock("@/shared/nes-features", async (importOriginal) => ({
  ...(await importOriginal<typeof NesFeatures>()),
  nesFeatures: flags,
}));
vi.mock("@/client/features/settings/DeleteAccountSettings", () => ({
  DeleteAccountSettings: () => "Delete account section",
}));
vi.mock("@/client/features/settings/McpConnectionsSettings", () => ({
  McpConnectionsSettings: () => "Agent connections section",
}));
vi.mock("@/client/features/settings/ApiKeySettings", () => ({
  ApiKeySettings: () => "API keys section",
}));
vi.mock("@/client/features/embeds/EmbedSettings", () => ({
  EmbedSettings: () => "Embeds section",
}));
// The project integrations page's other sections load their own data.
vi.mock("@/client/features/integrations/GoogleConnectionCard", () => ({
  GoogleConnectionCard: () => null,
}));
vi.mock("@/client/features/settings/IndexNowSettings", () => ({
  IndexNowSettings: () => "IndexNow section",
}));
vi.mock("@/client/features/settings/CrawlerAccessSettings", () => ({
  CrawlerAccessSettings: () => null,
}));
// Sections whose server functions pull in Worker-only modules, unrelated to
// these gates.
vi.mock("@/client/features/settings/PrivacySettings", () => ({
  PrivacySettings: () => null,
}));
vi.mock("@/client/features/every-app/ImportFromSelfHosted", () => ({
  ImportFromSelfHosted: () => null,
}));
vi.mock("@/client/features/every-app/MoveToEveryAppSettings", () => ({
  MoveToEveryAppSettings: () => null,
}));

// The account menu, open: its items render with the closed menu otherwise.
vi.mock("@/client/components/ui/dropdown-menu", () => ({
  DropdownMenu: Passthrough,
  DropdownMenuContent: Passthrough,
  DropdownMenuGroup: Passthrough,
  DropdownMenuItem: Passthrough,
  DropdownMenuLabel: Passthrough,
  DropdownMenuSeparator: () => null,
  DropdownMenuTrigger: Passthrough,
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  Link: Passthrough,
  useLocation: () => ({ pathname: "/" }),
  useMatchRoute: () => () => false,
}));
vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { email: "owner@example.com" } } }),
  signOutAndRedirect: vi.fn(),
}));
vi.mock("@/client/features/projects/ProjectSwitcher", () => ({
  ProjectSwitcher: () => null,
}));

function render(component: unknown) {
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a route's component, rendered bare
      createElement(component as ComponentType),
    ),
  );
}

beforeEach(() => {
  vi.stubEnv("AUTH_MODE", "hosted");
  flags.accountDeletion = false;
  flags.aiAgent = false;
  flags.reports = false;
});

afterEach(() => vi.unstubAllEnvs());

describe("neslead screen gates in hosted mode", () => {
  it("shows Billing in the account menu only with Autumn billing on", () => {
    const sidebar = () =>
      renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(
            SidebarProvider,
            null,
            createElement(Sidebar, {
              projectId: null,
              projectPending: false,
              ready: true,
            }),
          ),
        ),
      );
    expect(sidebar()).toContain("Sign out");
    expect(sidebar()).not.toContain("Billing");

    vi.stubEnv("BILLING_PROVIDER", "autumn");
    expect(sidebar()).toContain("Billing");
  });

  it("hides account deletion in settings unless it is on", () => {
    expect(render(settings.options.component)).not.toContain(
      "Delete account section",
    );

    flags.accountDeletion = true;
    expect(render(settings.options.component)).toContain(
      "Delete account section",
    );
  });

  it("hides agent connections and API keys in settings unless the agent is on", () => {
    for (const section of ["Agent connections section", "API keys section"])
      expect(render(settings.options.component)).not.toContain(section);

    flags.aiAgent = true;
    for (const section of ["Agent connections section", "API keys section"])
      expect(render(settings.options.component)).toContain(section);
  });

  it("hides the embeds section of a project's integrations unless reports are on", () => {
    vi.spyOn(integrations, "useParams").mockReturnValue({
      projectId: "project_1",
    });
    expect(render(integrations.options.component)).toContain(
      "IndexNow section",
    );
    expect(render(integrations.options.component)).not.toContain(
      "Embeds section",
    );

    flags.reports = true;
    expect(render(integrations.options.component)).toContain("Embeds section");
  });
});

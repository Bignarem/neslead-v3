/* eslint-disable max-lines -- la lista blanca crece con cada pantalla de upstream; partirla esconde excepciones */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Brand-safety net. See docs/nes/marca.md for what this test protects, how
 * to add an exception, and what to do when it goes red after pulling a new
 * upstream version.
 *
 * Task 4d exists because this leaked into a client-visible screen four
 * times, hand-fixed each time, and came back each time. The last case:
 * settings screens live behind an `isHosted` check, and both the
 * implementer and the reviewer read that as "hidden" — but the deployed
 * stage runs AUTH_MODE=hosted, so `isHosted` is TRUE there and those
 * screens are exactly the ones every client sees. Nobody reasoned about
 * flag *values*, only flag *names*. This test does neither: it does not
 * know what `isHosted`, `AI_AGENT_ENABLED`, or any other flag evaluates to.
 * It reads the source files as plain text. The only way a match doesn't
 * fail the build is an explicit line below, with a reason a human wrote
 * after checking the real gate against the real deployed .env.preview.
 *
 * Scope: src/client, src/routes and src/shared, plus the server renderers a
 * visitor reaches without a session (shared report page, its OG image, and
 * the embed pages), listed one by one in SCAN_FILES.
 */

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// Directories this test is responsible for: the routes, the client
// feature/component tree, and src/shared (copy both sides import, such as
// audit fix texts and legal URLs, which ends up on screen).
const SCAN_ROOTS = ["src/client", "src/routes", "src/shared"];

// Server renderers a visitor sees without a session: the shared report page
// (/s/$token), its OG image (/s/$token/og.png), the embed pages (/e/$token),
// and the rank-grid script that /s/$token/raw and /r/$reportId inject into a
// report document (src/shared/report-sandbox.ts). The report HTML itself is
// stored content, and /report-map only proxies map tiles. The rest of
// src/server (emails, MCP copy) is still out of scope.
const SCAN_FILES = [
  "src/server/features/reports/sharePage.tsx",
  "src/server/features/reports/reportSocialImage.tsx",
  "src/server/features/embeds/embedRoutes.ts",
  "src/server/features/embeds/EmbedService.ts",
  "src/report-widgets/rank-grid.ts",
  // El User-Agent del rastreador: el dueño de un sitio lo lee en sus logs y lo escribe en su
  // WAF o en robots.txt, así que es marca visible.
  "src/server/lib/audit/web-bot-auth.ts",
  // Los User-Agent con que se leen las páginas del cliente (sugerencias de keywords) y su
  // archivo de clave de IndexNow: llegan a los logs de su sitio igual que el del rastreador.
  "src/server/lib/scrape.ts",
  "src/server/features/indexnow/services/IndexNowService.ts",
  // Errores de conectar Search Console y GA4, encendidos en Integraciones.
  "src/server/features/gsc/services/GscService.ts",
  "src/server/features/ga4/services/Ga4Service.ts",
];

// Only files that can end up in a client's browser. Test files never render
// for a client — they're fixtures and assertions, not interface — so they're
// excluded structurally, the same way a comment is excluded structurally:
// neither is something a client can ever read.
const SCAN_EXTENSIONS = [".ts", ".tsx", ".css"];
const isTestFile = (path: string) => /\.test\.tsx?$/.test(path);

// Case-insensitive substrings that must never appear in anything a client
// can read. "openseo" alone also catches "OpenSEO", "openseo.so", and
// "openseo-dark"; "open-seo" separately catches the hyphenated GitHub/npm
// package spelling ("every-app/open-seo"), which "openseo" does not match.
const BANNED_NEEDLES = ["openseo", "open-seo", "dataforseo"];

interface WhitelistEntry {
  file: string;
  /** Substring expected on the flagged line (matched case-insensitively).
   * Keeps the entry valid across line-number drift from upstream merges —
   * if the substring is gone, the entry is stale and this test fails until
   * someone removes it. */
  match: string;
  /** Why this specific string is not client-visible marca. Required: an
   * exception with no reason is exactly how this leaked in three times. */
  reason: string;
}

// prettier-ignore
const WHITELIST: WhitelistEntry[] = [
  {
    file: "src/server/lib/audit/web-bot-auth.ts",
    match: "SIGNATURE_AGENT_ORIGIN = \"https://app.openseo.so\"",
    reason: "Origen de la firma Web Bot Auth: solo lo lee un verificador automático, no una persona. Pasa a app.neslead.com en el paso 7 del plan de migración, con el dominio propio (anotado en docs/nes/deuda-tecnica.md).",
  },
  // --- Internal identifiers: variable/constant/function names, module
  // paths, CSS theme names, localStorage keys, HTML id/aria plumbing. A
  // client never reads these as prose; they only ever appear as source code,
  // a devtools attribute, or an error-code key. ---
  {
    file: "src/client/components/SerpLocationCombobox.tsx",
    match: "@/server/lib/dataforseo/serp-locations",
    reason: "Ruta de módulo interna del servidor (import type), no es texto de interfaz.",
  },
  {
    file: "src/client/features/backlinks/useBacklinksFilters.ts",
    match: "MAX_DATAFORSEO_FILTER_CONDITIONS",
    reason: "Nombre de constante interna (límite de condiciones de filtro), nunca se muestra en pantalla.",
  },
  {
    file: "src/client/features/domain/components/DomainFilterPanel.tsx",
    match: "MAX_DATAFORSEO_FILTER_CONDITIONS",
    reason: "Nombre de constante interna (límite de condiciones de filtro), nunca se muestra en pantalla.",
  },
  {
    file: "src/client/features/domain/components/KeywordsTab.tsx",
    match: "MAX_DATAFORSEO_FILTER_CONDITIONS",
    reason: "Nombre de constante interna (límite de condiciones de filtro), nunca se muestra en pantalla.",
  },
  {
    file: "src/client/features/domain/components/PagesTab.tsx",
    match: "MAX_DATAFORSEO_FILTER_CONDITIONS",
    reason: "Nombre de constante interna (límite de condiciones de filtro), nunca se muestra en pantalla.",
  },
  {
    file: "src/client/lib/active-project.ts",
    match: "openseo:lastProjectId",
    reason: "Clave de localStorage, identificador interno que el cliente nunca lee.",
  },
  {
    file: "src/client/lib/theme.ts",
    match: "openseo",
    reason: "Nombres de tema de daisyUI; deben coincidir con app.css. Son plumbing (atributo data-theme en el DOM), no prosa que un cliente lee — cambiarlos es un rediseño de identidad visual aparte, no un caso de marca ajena visible.",
  },
  {
    file: "src/client/styles/app.css",
    match: "openseo",
    reason: "Selectores CSS para los temas 'openseo'/'openseo-dark' (ver src/client/lib/theme.ts); identificadores de plumbing, no texto visible.",
  },
  {
    file: "src/client/lib/error-messages.ts",
    match: "DATAFORSEO_AUTH_FAILED",
    reason: "Clave de un código de error definido en src/shared/error-codes.ts; renombrarlo es un refactor más amplio (server + client + tests) fuera de esta tarea. El mensaje visible ya no nombra la marca.",
  },
  {
    file: "src/client/lib/error-messages.ts",
    match: "DATAFORSEO_API_KEY",
    reason: "Nombre real del secreto de entorno, citado solo en los mensajes de self-host y Every App, para quien administra el despliegue. En hosted el mensaje es genérico y manda a soporte (error-messages.test.ts lo fija).",
  },
  {
    file: "src/routes/_app/help/dataforseo-api-key.tsx",
    match: "DATAFORSEO_API_KEY",
    reason: "Nombre real del secreto de entorno en Cloudflare (ver .env.preview); el comando/nombre exacto que hay que teclear para configurarlo. La prosa alrededor ya no nombra la marca.",
  },
  {
    file: "src/routes/_app/help/dataforseo-api-key.tsx",
    match: "DATAFORSEO_API_ACCESS_URL",
    reason: "URL real de alta del proveedor (app.dataforseo.com/api-access), necesaria para completar el trámite operativo; no hay equivalente propio a la que enlazar.",
  },
  {
    file: "src/routes/_app/help/dataforseo-api-key.tsx",
    match: "/_app/help/dataforseo-api-key",
    reason: "Ruta/nombre de archivo de esta misma página de ayuda para el operador de una instalación propia. Su beforeLoad lanza notFound() con isHostedClientAuthMode() (dataforseo-api-key.tsx:17), y staging corre AUTH_MODE=hosted.",
  },
  {
    file: "src/routes/_app/help/dataforseo-api-key.tsx",
    match: "DataforseoApiKeyHelpPage",
    reason: "Nombre de función/componente que refleja el nombre del archivo de ruta, no texto visible.",
  },

  // --- Gated behind AI_AGENT_ENABLED, off unless exactly "true"
  // (src/shared/nes-features.ts), so a missing variable keeps it off: the
  // route throws notFound() in beforeLoad, or the parent drops the
  // component from render. Each entry names the exact gate and confirms
  // (via `grep -rln` at review time) that the file has no other importer. ---
  {
    file: "src/client/features/sam/SamSetupGate.tsx",
    match: "OpenSEO",
    reason: "Solo lo importa SamChat.tsx, que solo se usa en src/routes/_app/p/$projectId/sam.tsx, cuyo beforeLoad lanza notFound() si nesFeatures.aiAgent es falso (línea 13), AI_AGENT_ENABLED apagada salvo \"true\".",
  },
  {
    file: "src/client/features/sam/SamSidebarPanel.tsx",
    match: "OpenSEO",
    reason: "Solo lo importa Sidebar.tsx, que lo pinta solo si onSamRoute es verdadero; onSamRoute exige nesFeatures.aiAgent (Sidebar.tsx:145). Con AI_AGENT_ENABLED apagada salvo \"true\" nunca se pinta.",
  },
  {
    file: "src/routes/_app/ai.tsx",
    match: "openseo",
    reason: "El beforeLoad de esta misma ruta lanza notFound() si nesFeatures.aiAgent es falso (línea 77; AI_AGENT_ENABLED apagada salvo \"true\"), antes de que el componente con este texto se monte.",
  },
  {
    file: "src/routes/_app/ai.tsx",
    match: "open-seo",
    reason: "Mismo gate que la entrada anterior de este archivo (beforeLoad -> notFound() con AI_AGENT_ENABLED apagada); cubre la forma con guion (every-app/open-seo) de los comandos de instalación de skills.",
  },

  // --- Gated behind ONBOARDING_ENABLED, off unless exactly "true"
  // (src/shared/nes-features.ts): both onboarding routes throw notFound() in
  // beforeLoad when the flag is off, matching the pattern already proven
  // for AI_AGENT_ENABLED. Before this task neither route checked the flag
  // at all — only the auto-redirect into onboarding did — so the route was
  // reachable by direct URL despite the flag. See docs/nes/marca.md. ---
  {
    file: "src/client/features/onboarding/AnalyticsOnboardingStep.tsx",
    match: "Help make OpenSEO better",
    reason: "Solo lo importa PostSignupOnboarding.tsx, que solo usa src/routes/_authenticated.onboarding.index.tsx; su beforeLoad lanza notFound() si nesFeatures.onboarding es falso (línea 58): ONBOARDING_ENABLED apagada salvo \"true\".",
  },
  {
    file: "src/client/features/onboarding/AnalyticsOnboardingStep.tsx",
    match: "help improve OpenSEO.",
    reason: "Mismo gate que la entrada anterior (_authenticated.onboarding.index.tsx:58, ONBOARDING_ENABLED apagada).",
  },
  {
    file: "src/client/features/onboarding/OnboardingCard.tsx",
    match: "OpenSEO",
    reason: "Solo lo importa PostSignupOnboarding.tsx, detrás del mismo notFound() de _authenticated.onboarding.index.tsx:58 (ONBOARDING_ENABLED apagada). La línea es solo la palabra, así que el match no puede ser más estrecho.",
  },
  {
    file: "src/client/features/dashboard/DashboardSetupAction.tsx",
    match: "Use OpenSEO to set up a separate project",
    reason: "Solo lo importa DashboardOnboarding.tsx, que DashboardPage.tsx:156 deja fuera del árbol si nesFeatures.onboarding es falso (ONBOARDING_ENABLED apagada salvo \"true\").",
  },
  {
    file: "src/client/features/dashboard/DashboardSetupAction.tsx",
    match: "\"https://app.openseo.so\"",
    reason: "Mismo gate que la entrada anterior (DashboardPage.tsx:156, ONBOARDING_ENABLED apagada).",
  },
  {
    file: "src/client/features/dashboard/DashboardSetupAction.tsx",
    match: "OpenSEO skills set up in this agent",
    reason: "Mismo gate (DashboardPage.tsx:156, ONBOARDING_ENABLED apagada); además es el paso \"skills\", que dashboardSteps.ts:89 quita con AI_AGENT_ENABLED apagada.",
  },
  {
    file: "src/client/features/dashboard/dashboardSteps.ts",
    match: "Use OpenSEO inside Claude",
    reason: "Paso \"mcp\": getVisibleSteps lo quita con AI_AGENT_ENABLED apagada (dashboardSteps.ts:89), y su único consumidor, DashboardOnboarding, no se pinta con ONBOARDING_ENABLED apagada (DashboardPage.tsx:156).",
  },
  {
    file: "src/client/features/dashboard/dashboardSteps.ts",
    match: "Try OpenSEO skills",
    reason: "Paso \"skills\": mismo doble gate que la entrada anterior (dashboardSteps.ts:89 y DashboardPage.tsx:156).",
  },

  // --- Gated behind AI_AGENT_ENABLED, off unless exactly "true", so a
  // missing variable keeps it off. Each entry names every importer chain and
  // the gate it ends at. ---
  {
    file: "src/client/features/dashboard/DashboardAgentCard.tsx",
    match: "Use OpenSEO in ChatGPT or Claude",
    reason: "Solo lo importa DashboardPage.tsx, que pinta DashboardAgentCard y DashboardAgentPromptCard solo con nesFeatures.aiAgent (DashboardPage.tsx:123; AI_AGENT_ENABLED apagada salvo \"true\").",
  },
  {
    file: "src/client/features/dashboard/DashboardAgentCard.tsx",
    match: "Use OpenSEO to audit",
    reason: "DashboardAgentPromptCard, mismo gate que la entrada anterior (DashboardPage.tsx:123, AI_AGENT_ENABLED apagada).",
  },
  {
    file: "src/client/features/ai-mcp/AgentSetupPanel.tsx",
    match: "configure OpenSEO for you",
    reason: "Lo importan AgentSetup.tsx (solo desde PostSignupOnboarding, tras el notFound() de _authenticated.onboarding.index.tsx:58 con ONBOARDING_ENABLED apagada) y DashboardSetupAction.tsx (tras DashboardPage.tsx:156, ONBOARDING_ENABLED apagada).",
  },
  {
    file: "src/client/features/ai-mcp/AgentSetupPanel.tsx",
    match: "OpenSEO plugin",
    reason: "Mismos dos caminos y gates que la entrada anterior (onboarding.index.tsx:58 y DashboardPage.tsx:156).",
  },
  {
    file: "src/client/features/ai-mcp/AgentSetupPanel.tsx",
    match: "openseo.so/docs/agent-setup",
    reason: "Mismos dos caminos y gates que la entrada anterior (onboarding.index.tsx:58 y DashboardPage.tsx:156).",
  },
  {
    file: "src/client/features/ai-mcp/agentInstalls.ts",
    match: "claude.ai/directory/connectors/openseo",
    reason: "Lo importan AgentSetup.tsx (onboarding.index.tsx:58), DashboardSetupAction.tsx (DashboardPage.tsx:156, ONBOARDING_ENABLED apagada) y DashboardAgentCard.tsx (DashboardPage.tsx:123, AI_AGENT_ENABLED apagada).",
  },
  {
    file: "src/client/features/ai-mcp/agentSetupPrompt.ts",
    match: ".agents/skills/setup-openseo/SKILL.md?raw",
    reason: "Ruta de módulo (import ?raw), no texto. El texto que carga solo se muestra por AgentSetup (onboarding.index.tsx:58), DashboardSetupAction (DashboardPage.tsx:156) y src/routes/_app/ai.tsx, cuyo beforeLoad lanza notFound() con AI_AGENT_ENABLED apagada (línea 77).",
  },
  {
    file: "src/client/features/ai-mcp/agentSetupPrompt.ts",
    match: "https://app.openseo.so",
    reason: "Cadena que se busca para reemplazarla por el origen propio; mismos tres caminos y gates que la entrada anterior.",
  },
  {
    file: "src/client/features/sam/SamBetaGate.tsx",
    match: "the OpenSEO MCP and skills",
    reason: "Solo lo importa SamChat.tsx, que solo usa src/routes/_app/p/$projectId/sam.tsx; su beforeLoad lanza notFound() si nesFeatures.aiAgent es falso (línea 13), AI_AGENT_ENABLED apagada salvo \"true\".",
  },
  {
    file: "src/client/features/sam/SamBetaGate.tsx",
    match: "recommend using OpenSEO there",
    reason: "Mismo gate que la entrada anterior (sam.tsx:13, AI_AGENT_ENABLED apagada).",
  },
  {
    file: "src/client/features/settings/McpConnectionsSettings.tsx",
    match: "signed in to OpenSEO with OAuth",
    reason: "Solo lo pinta src/routes/_app/settings/index.tsx:47 con isHosted && aiAgentEnabled; aiAgentEnabled es nesFeatures.aiAgent (línea 33), falso salvo AI_AGENT_ENABLED=\"true\".",
  },
  {
    file: "src/client/features/settings/McpConnectionsSettings.tsx",
    match: "sign in to OpenSEO again",
    reason: "Mismo gate que la entrada anterior (settings/index.tsx:47, AI_AGENT_ENABLED apagada).",
  },
  {
    file: "src/client/features/settings/McpConnectionsSettings.tsx",
    match: "stripe projects add openseo/api",
    reason: "Mismo gate que la entrada anterior (settings/index.tsx:47, AI_AGENT_ENABLED apagada).",
  },

  // --- Every App mode only (AUTH_MODE=everyapp). Staging runs
  // AUTH_MODE=hosted, so these branches never render there. ---
  {
    file: "src/client/features/every-app/ImportFromSelfHosted.tsx",
    match: "self-hosted OpenSEO",
    reason: "Solo lo pinta EveryAppSettings en src/routes/_app/settings/index.tsx:45, con isEveryAppClientAuthMode() (AUTH_MODE === \"everyapp\"); staging corre AUTH_MODE=hosted.",
  },
  {
    file: "src/client/features/every-app/ImportFromSelfHosted.tsx",
    match: "from an OpenSEO you host",
    reason: "Mismo gate que la entrada anterior (settings/index.tsx:45, solo AUTH_MODE=everyapp).",
  },
  {
    file: "src/client/features/every-app/MoveToEveryAppSettings.tsx",
    match: "everyapp.com/docs/apps/openseo",
    reason: "settings/index.tsx:51 devuelve null si isHosted || isEveryAppClientAuthMode(); solo se pinta en modos self-hosted (cloudflare_access, local_noauth). Staging corre AUTH_MODE=hosted.",
  },
  {
    file: "src/client/features/every-app/MoveToEveryAppSettings.tsx",
    match: "OpenSEO on your Gateway",
    reason: "Mismo gate que la entrada anterior (settings/index.tsx:51, oculto con AUTH_MODE=hosted).",
  },
  {
    file: "src/client/features/every-app/MoveToEveryAppSettings.tsx",
    match: "github.com/every-app/open-seo",
    reason: "Mismo gate que la entrada anterior (settings/index.tsx:51, oculto con AUTH_MODE=hosted).",
  },
  {
    file: "src/client/features/every-app/MoveToEveryAppSettings.tsx",
    match: "self-hosted OpenSEO.",
    reason: "Mismo gate que la entrada anterior (settings/index.tsx:51, oculto con AUTH_MODE=hosted).",
  },
  {
    file: "src/client/features/every-app/MoveToEveryAppSettings.tsx",
    match: "openseo.yourdomain.com",
    reason: "Mismo gate que la entrada anterior (settings/index.tsx:51, oculto con AUTH_MODE=hosted).",
  },
  {
    file: "src/client/features/every-app/runEveryAppMove.ts",
    match: "OpenSEO on your Gateway",
    reason: "Solo lo importa MoveToEveryAppSettings.tsx, oculto con AUTH_MODE=hosted (settings/index.tsx:51).",
  },
  {
    file: "src/client/features/every-app/runEveryAppMove.ts",
    match: "different OpenSEO versions",
    reason: "Mismo gate que la entrada anterior (solo MoveToEveryAppSettings, settings/index.tsx:51).",
  },
  {
    file: "src/client/features/crawler-access/CrawlerAccessForm.tsx",
    match: "--app openseo",
    reason: "Rama de CrawlerAccessSetupHint dentro de if (isEveryAppClientAuthMode()) (CrawlerAccessForm.tsx:22); con AUTH_MODE=hosted se pinta la otra rama. Además es el nombre real de la app en el comando.",
  },

  // --- Off unless VITE_OPENSEO_LEGACY_DOCKER=true, which staging does not
  // set (per the v0.1.32 brief). ---
  {
    file: "src/client/layout/AppShellParts.tsx",
    match: "SELF_HOSTING_DOCKER.md#move-from-the-old-docker-image",
    reason: "DOCKER_MOVE_URL solo se usa en LegacyDockerBanner, que devuelve null si VITE_OPENSEO_LEGACY_DOCKER !== \"true\" (AppShellParts.tsx:61); staging no define esa variable.",
  },
  {
    file: "src/client/layout/AppShellParts.tsx",
    match: "VITE_OPENSEO_LEGACY_DOCKER",
    reason: "Nombre real de la variable de entorno que hace de gate; no es texto visible.",
  },
  {
    file: "src/client/layout/AppShellParts.tsx",
    match: "openseo:docker-move-dismissed",
    reason: "Clave de localStorage, identificador interno que el cliente nunca lee.",
  },

  // --- Internal identifiers added by upstream v0.1.32 or by widening the
  // scan to src/shared and the public server renderers. ---
  {
    file: "src/client/widgets/useMcpHost.ts",
    match: "\"openseo-dark\" : \"openseo\"",
    reason: "Nombres de tema de daisyUI (ver src/client/lib/theme.ts y app.css); atributo data-theme, no prosa.",
  },
  {
    file: "src/client/widgets/useMcpHost.ts",
    match: "_meta?.openSeoWidget",
    reason: "Clave del protocolo entre el servidor MCP (src/server/mcp/widget-results.ts) y el widget; nunca se muestra.",
  },
  {
    file: "src/client/components/ui/chart.tsx",
    match: "[data-theme=openseo-dark]",
    reason: "Selector CSS del tema oscuro de daisyUI (ver src/client/lib/theme.ts); identificador, no texto visible.",
  },
  {
    file: "src/client/features/backlinks/backlinksFilterTypes.ts",
    match: "MAX_DATAFORSEO_FILTER_CONDITIONS",
    reason: "Nombre de constante interna (límite de condiciones de filtro), nunca se muestra en pantalla.",
  },
  {
    file: "src/shared/chatgpt-sign-in.ts",
    match: "https://openseo.local",
    reason: "Base ficticia para que new URL() acepte una ruta relativa; solo se leen pathname y searchParams, nunca se muestra.",
  },
  {
    file: "src/shared/embeds.ts",
    match: "openseo-embed",
    reason: "id del elemento <script> que lleva el JSON de la página embebida; plumbing del DOM.",
  },
  {
    file: "src/shared/error-codes.ts",
    match: "DATAFORSEO_AUTH_FAILED",
    reason: "Código de error interno (ver la entrada de error-messages.ts); su mensaje visible ya no nombra la marca.",
  },
  {
    file: "src/shared/gateway-setup-messages.ts",
    match: "DATAFORSEO_NOT_SET_UP_MESSAGE",
    reason: "Nombre de constante interna.",
  },
  {
    file: "src/shared/gateway-setup-messages.ts",
    match: "secret set DATAFORSEO_API_KEY",
    reason: "Nombre real del secreto en el comando que hay que teclear; el resto del mensaje ya dice 'the data provider'. Solo sale tras un gateway de Every App.",
  },
  {
    file: "src/shared/guest-account.ts",
    match: "guest.openseo.invalid",
    reason: "Dominio sintético de los correos de cuentas invitadas; solo lo importa código de servidor (src/server/auth, src/lib/auth.ts), y con INVITE_ONLY_SIGNUP=true no se crean invitados.",
  },
  {
    file: "src/shared/mcp-contracts.ts",
    match: "ui://openseo/research-v1.html",
    reason: "URI del recurso MCP del widget; identificador del protocolo, no texto.",
  },
  {
    file: "src/shared/privacy-choices.ts",
    match: "openseo_privacy",
    reason: "Nombre de cookie, identificador interno.",
  },
  {
    file: "src/shared/privacy-choices.ts",
    match: "host.endsWith(\".openseo.so\")",
    reason: "Lógica que decide el dominio de la cookie; en un host de neslead es falsa y nada se muestra.",
  },
  {
    file: "src/shared/privacy-choices.ts",
    match: "Domain=openseo.so",
    reason: "Rama de la misma lógica de dominio de cookie; solo aplica en openseo.so.",
  },
  {
    file: "src/shared/privacy-choices.ts",
    match: "openseo:privacy-choices-changed",
    reason: "Nombre de evento del DOM, identificador interno.",
  },
  {
    file: "src/shared/selfhost-checks.ts",
    match: "looksLikeDataForSeoKey",
    reason: "Nombre de función interna.",
  },
  {
    file: "src/server/features/embeds/embedRoutes.ts",
    match: "virtual:openseo-mcp-widget",
    reason: "Id de módulo virtual de Vite (vite-plugin-mcp-widgets.ts); no es texto.",
  },

  // --- Detrás de AI_VISIBILITY_ENABLED, apagada salvo que valga exactamente
  // "true" (src/shared/nes-features.ts:9). Bandera nueva: sin definir, la etapa la tiene apagada. ---
  {
    file: "src/client/features/ai-visibility/AiResearchSetupGate.tsx",
    match: "It needs DataForSEO and OpenRouter on your Every App gateway",
    reason: "Solo lo importan src/routes/_app/p/$projectId/ai-visibility.tsx (layout de Prompt Tracking, Prompt Research y el historial) y prompt-explorer.tsx; sus beforeLoad lanzan notFound() si !nesFeatures.aiVisibility (ai-visibility.tsx:14, prompt-explorer.tsx:19).",
  },
  {
    file: "src/client/features/ai-visibility/AiResearchSetupGate.tsx",
    match: "use the DataForSEO and OpenRouter keys",
    reason: "Mismo gate que la entrada anterior (ai-visibility.tsx:14 y prompt-explorer.tsx:19, AI_VISIBILITY_ENABLED).",
  },
  {
    file: "src/client/features/ai-visibility/OpenRouterKeyGate.tsx",
    match: "come from your DataForSEO account",
    reason: "Solo lo importa AiResearchSetupGate.tsx, detrás de ai-visibility.tsx:14 y prompt-explorer.tsx:19 (notFound() con AI_VISIBILITY_ENABLED apagada).",
  },
  {
    file: "src/client/features/ai-visibility/OpenRouterKeyGate.tsx",
    match: "restart OpenSEO, then confirm",
    reason: "Mismo gate que la entrada anterior (solo AiResearchSetupGate, ai-visibility.tsx:14 y prompt-explorer.tsx:19).",
  },
  {
    file: "src/client/features/ai-visibility/TrackerEditor.tsx",
    match: "configure the DataForSEO API key",
    reason: "Solo lo importa PromptTrackingPage.tsx, que solo usa src/routes/_app/p/$projectId/ai-visibility/index.tsx, hija del layout ai-visibility.tsx cuyo beforeLoad lanza notFound() con AI_VISIBILITY_ENABLED apagada (línea 14).",
  },

  // --- Detrás de REPORTS_ENABLED, apagada salvo que valga exactamente "true".
  // Son rutas de servidor: src/server.ts:236 responde 404 a /s/** antes de
  // enrutar (prefijo en src/server/lib/nes-features.ts:32). ---
  {
    file: "src/routes/s/$token/og[.]png.ts",
    match: "https://openseo.so/social-card.jpg",
    reason: "Ruta /s/$token/og.png: server.ts:236 la corta con 404 por el prefijo /s/ (nes-features.ts:32) mientras REPORTS_ENABLED no valga \"true\".",
  },
  {
    file: "src/server/features/reports/reportSocialImage.tsx",
    match: "OpenSEO",
    reason: "Solo lo importa src/routes/s/$token/og[.]png.ts, cortada por server.ts:236 (prefijo /s/, nes-features.ts:32, REPORTS_ENABLED). La línea es solo la palabra.",
  },
  {
    file: "src/server/features/reports/sharePage.tsx",
    match: "openseo.so/?utm_source=shared_report",
    reason: "Solo lo importa src/routes/s/$token/index.ts, cortada por server.ts:236 (prefijo /s/, nes-features.ts:32) mientras REPORTS_ENABLED no valga \"true\".",
  },
  {
    file: "src/server/features/reports/sharePage.tsx",
    match: "Try OpenSEO",
    reason: "Mismo gate que la entrada anterior (server.ts:236, REPORTS_ENABLED).",
  },
  {
    file: "src/server/features/reports/sharePage.tsx",
    match: "- OpenSEO`",
    reason: "<title> y metadatos og/twitter de la misma página; mismo gate (server.ts:236, REPORTS_ENABLED).",
  },
  {
    file: "src/server/features/reports/sharePage.tsx",
    match: "content=\"OpenSEO\"",
    reason: "og:site_name de la misma página; mismo gate (server.ts:236, REPORTS_ENABLED).",
  },
  {
    file: "src/server/features/reports/sharePage.tsx",
    match: "Made with OpenSEO",
    reason: "Pie de la misma página; mismo gate (server.ts:236, REPORTS_ENABLED).",
  },
];

function listFiles(root: string): string[] {
  const absoluteRoot = join(REPO_ROOT, root);
  const entries = readdirSync(absoluteRoot, {
    recursive: true,
    withFileTypes: true,
  });
  const files: string[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!SCAN_EXTENSIONS.some((ext) => entry.name.endsWith(ext))) continue;
    if (isTestFile(entry.name)) continue;
    files.push(relative(REPO_ROOT, join(entry.parentPath, entry.name)));
  }
  return files;
}

/**
 * Strips comments conservatively so the check never produces a false
 * negative. Block comments (including JSDoc and `{/* JSX *\/}`) are removed
 * entirely, replaced by the same number of newlines so line numbers in the
 * failure report stay accurate. Only *whole-line* `//` comments are
 * stripped — a trailing `//` on a code line is left alone on purpose,
 * because naively cutting a line at the first `//` would also truncate
 * `https://openseo.so` into `https:`, silently hiding the one thing this
 * test exists to catch.
 */
function stripComments(source: string): string {
  const withoutBlocks = source.replace(/\/\*[\s\S]*?\*\//g, (block) =>
    "\n".repeat((block.match(/\n/g) ?? []).length),
  );
  return withoutBlocks
    .split("\n")
    .map((line) => (line.trim().startsWith("//") ? "" : line))
    .join("\n");
}

interface Hit {
  file: string;
  line: number;
  content: string;
  needle: string;
}

function scan(): Hit[] {
  const hits: Hit[] = [];
  for (const file of [...SCAN_ROOTS.flatMap(listFiles), ...SCAN_FILES]) {
    const raw = readFileSync(join(REPO_ROOT, file), "utf8");
    const cleaned = stripComments(raw).split("\n");
    cleaned.forEach((line, index) => {
      const lower = line.toLowerCase();
      const needle = BANNED_NEEDLES.find((n) => lower.includes(n));
      if (needle) {
        hits.push({ file, line: index + 1, content: line.trim(), needle });
      }
    });
  }
  return hits;
}

describe("marca: sin OpenSEO, openseo.so, ni el proveedor de datos SEO en la interfaz", () => {
  it("no deja marca ajena visible en src/client, src/routes, src/shared ni las páginas públicas del servidor", () => {
    const hits = scan();
    const usedWhitelistEntries = new Set<WhitelistEntry>();

    const violations = hits.filter((hit) => {
      const entry = WHITELIST.find(
        (candidate) =>
          candidate.file === hit.file &&
          hit.content.toLowerCase().includes(candidate.match.toLowerCase()),
      );
      if (entry) {
        usedWhitelistEntries.add(entry);
        return false;
      }
      return true;
    });

    // A whitelist entry that matches nothing is stale — the exact silent
    // drift that let this leak back in three times before. Fail loudly so
    // someone removes it instead of it quietly outliving the code it once
    // excused.
    const staleEntries = WHITELIST.filter(
      (entry) => !usedWhitelistEntries.has(entry),
    );

    if (staleEntries.length > 0) {
      const details = staleEntries
        .map((entry) => `  ${entry.file}\n    esperaba: "${entry.match}"`)
        .join("\n\n");
      expect.fail(
        `${staleEntries.length} excepción(es) de la lista blanca en marca.test.ts ya no coinciden con nada:\n\n${details}\n\n` +
          `Qué hacer: si el texto se tradujo o se quitó, borra la excepción. Si el archivo ` +
          `cambió de forma, actualiza el "match" para que apunte al texto real. Ver docs/nes/marca.md.`,
      );
    }

    if (violations.length > 0) {
      const details = violations
        .map(
          (hit) =>
            `  ${hit.file}:${hit.line}\n    "${hit.content}"\n    -> contiene "${hit.needle}"`,
        )
        .join("\n\n");
      expect.fail(
        `Marca del proyecto original visible para un cliente en ${violations.length} lugar(es):\n\n${details}\n\n` +
          `Qué hacer:\n` +
          `  1. Si un cliente puede llegar a esa pantalla, tradúcelo o quítale la marca.\n` +
          `  2. Si es un identificador interno, o está genuinamente detrás de una bandera ` +
          `verificada en .env.preview (beforeLoad -> notFound(), o el padre deja de renderizarlo), ` +
          `añade una excepción en el WHITELIST de este archivo con el motivo escrito.\n` +
          `Nunca asumas que "no tiene bandera" o "no está enlazado" significa inalcanzable — ` +
          `comprueba el valor real en .env.preview. Ver docs/nes/marca.md.`,
      );
    }
  });
});

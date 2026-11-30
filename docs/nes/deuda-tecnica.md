# Deuda técnica

Cosas que se resolvieron con un atajo a propósito, no por descuido. Cada entrada dice qué se
quitó, por qué, qué se pierde mientras tanto, y el paso exacto para revertir.

## Áreas de upstream apagadas por bandera (2026-11-30)

**Qué se apagó:** el cliente solo ve keywords, posiciones, auditoría, backlinks, dominio,
guardadas, Search Console y GA4 (decisión de Neudys). El resto de lo que trajo upstream v0.1.32
se apaga con cuatro banderas, sin borrar código. Se leen desde un solo sitio:
`src/shared/nes-features.ts` en el cliente y `src/server/lib/nes-features.ts` en el servidor.

**Cómo se corta cada área**, igual para las cuatro:

- Rutas de la app: `beforeLoad` con `notFound()`; los items del menú desaparecen
  (`src/client/navigation/items.ts`).
- Rutas de servidor: `src/server.ts` responde 404 por prefijo antes de enrutar
  (`nesDisabledPathResponse`).
- Funciones de servidor: el middleware `requireNesFeatureMiddleware` rechaza con `NOT_FOUND`.
- Despliegue: las cuatro van en `dataEnv` de `deploy/alchemy/alchemy.run.ts`, y en
  `envPrefix` de `vite.config.ts` para el cliente.

**Más seguras que `AI_AGENT_ENABLED`:** las cuatro nuevas están apagadas salvo que valgan
exactamente `"true"`; una variable que falta nunca expone un área. `AI_AGENT_ENABLED` conserva
el patrón de upstream (encendida salvo `"false"`), así que olvidarla en un archivo de entorno
enciende el agente. Si se toca esa bandera, conviene pasarla al mismo patrón.

**Para encender una, se pone en `"true"` en el archivo de entorno de la etapa y se redespliega.
Antes, revisar:**

- `AI_VISIBILITY_ENABLED` (AI Visibility, Prompt Research, Prompt Explorer, Brand Lookup, la
  descarga `/api/ai-visibility/download` y el planificador de `src/server.ts`): la clave de
  OpenRouter, el coste por respuesta (OpenRouter y DataForSEO) y el planificador, que corre cada
  5 minutos y llega a 1000 respuestas por tick.
- `LOCAL_SEO_ENABLED` (Local SEO, sus mapas `/api/local-seo/**` y Google Maps): los créditos de
  DataForSEO del grid de mapas y `GOOGLE_MAPS_API_KEY`.
- `REPORTS_ENABLED` (informes y plantillas, `/s/**`, `/e/**`, `/r/**`, `/report-map/**` y la
  sección de embeds en las integraciones del proyecto): la marca de OpenSEO en
  `src/server/features/reports/sharePage.tsx`, en la imagen OG
  (`reportSocialImage.tsx`, `src/routes/s/$token/og[.]png.ts`) y el mensaje de
  `src/server/features/reports/services/ReportService.ts:258`. Hoy están en la lista blanca de
  `marca.test.ts` solo porque esta bandera las corta.
- `ACCOUNT_DELETION_ENABLED` (sección de borrar cuenta en los ajustes, las funciones de
  `src/serverFunctions/account-deletion.ts` y el cron diario de bajas): las llamadas a Autumn sin
  protección en `AccountDeletionService.ts:91,120,260`, que fallan con `BILLING_PROVIDER=none`,
  y el cron, que borra cuentas sin nadie delante.

**Qué no corta:**

- Las herramientas MCP y el chat Sam llegan a esos servicios sin pasar por estas banderas. Hoy
  no importa porque `AI_AGENT_ENABLED=false` cierra `/mcp` y `/agents/**`; si se enciende el
  agente con alguna de estas áreas apagada, el agente sí las alcanza.
- Las rutas bajo `/p/$projectId` tienen `ssr: false` y `/connect` también, así que su 404 es el
  del router tras hidratar, no un 404 HTTP. No se filtra contenido: `beforeLoad` corre antes de
  montar el componente.

## Agente apagado también en el servidor (2026-11-30)

Con `AI_AGENT_ENABLED=false`, `src/server.ts` responde 404 a `/mcp`, a su proveedor OAuth
(`/api/auth/oauth2/authorize|token|register`, `/api/oauth/guest`, `/api/oauth/consent` y
`/.well-known/oauth-*`) y al socket de Sam (`/agents/**`). `/connect` da 404 por `beforeLoad`,
y el item "Context" sale del menú (la ruta sigue: `WebsiteSetupReview.tsx` enlaza ahí). Hasta
ahora la bandera no llegaba al worker; ahora va en `dataEnv`.

`/stripe-projects/login` da 404 salvo que el cobro esté activo (hosted con
`BILLING_PROVIDER=autumn`), y su función de servidor no devuelve la cuenta. El cliente lee
`BILLING_PROVIDER` por `envPrefix`.

## Paywall de la interfaz con `BILLING_PROVIDER=none` (2026-11-30)

Con el cobro apagado, `getOrganizationBillingAccount` devuelve una cuenta «paid» sintética con
`metered: false`, sin llamar a Autumn. Antes lanzaba por falta de `AUTUMN_SECRET_KEY` y la
interfaz caía a plan gratis (rank tracking y auditoría limitados aunque el servidor lo
permitía). `useCreditBalance` no marca «sin créditos» ni «pocos créditos» con una cuenta sin
medición. La página `/billing` sigue mostrando saldos en $0.00 si alguien entra por URL: se
resuelve cuando llegue el cobro propio (fase 6).

## Crons de upstream v0.1.32 en staging (2026-11-30)

**Estado real:** `.env.preview` ya tiene `WORKERS_PAID_PLAN=true`, y el worker `open-seo-neslead`
tiene sus dos crons registrados desde el 2026-09-04 (`*/5 * * * *` y `17 3 * * *`, consultado
por la API de Cloudflare). La entrada de arriba describe el atajo, pero en staging ya no está
activo.

**Lo que arranca con v0.1.32** (`src/server.ts`, manejador `scheduled`):

- `17 3 * * *`: limpieza de OAuth KV y, en modo hosted, el barrido de referidos de Dub, el
  borrado de datos de Google sin uso y las bajas de cuenta vencidas (`AccountDeletionService`).
- `*/5 * * * *`: el vigilante de auditorías atascadas, los chequeos de posiciones programados
  (gastan DataForSEO) y AI Visibility programado (gasta OpenRouter y DataForSEO, hasta 1000
  respuestas por tick).

Sobre una base recreada no hay trackers ni prompts, así que no se gasta nada hasta que alguien
los configure. Antes de encender AI Visibility o de dar acceso a un cliente se revisa cada uno
(paso 1 del plan de migración).

## Límites de CPU y cron triggers desactivados en previews sobre plan gratis (T7)

**Qué se quitó:** en `alchemy.run.ts`, el worker `open-seo` (app principal) y `open-seo-audit`
dejaron de pedir `limits: { cpuMs: 300_000 }` en cualquier etapa que no sea prod ni self-host,
salvo que `WORKERS_PAID_PLAN=true` esté en el archivo de entorno (self-host, `cloudflare_access`,
nunca pidió este límite — eso no cambió). Lo mismo con los cron triggers del worker `open-seo`
(rank checks cada 5 min + GC diario de OAuth KV), con un matiz importante: **este gate afecta
solo a la etapa alojada (`neslead` y cualquier otra preview), nunca a `selfhost`**. Self-host
sigue registrando sus crons exactamente como antes, sin condición — no tenía el problema de
cuota y no debía tocarse. Solo una etapa que no sea prod ni self-host deja de registrar sus
crons hasta que `WORKERS_PAID_PLAN=true`.

**Por qué:** al desplegar la etapa `neslead` (staging, modo hosted) contra el plan gratis de
Cloudflare Workers de esta cuenta, ambas cosas la rechazan:

- `limits.cpuMs` es una función exclusiva de plan pago (`BadRequest: CPU limits are not
supported for the Free plan`).
- Los cron triggers tienen un tope de 5 por cuenta en el plan gratis, compartido con otros
  proyectos de la cuenta (`amja-scheduled-rebuild`, `nespos-outbox-cron`); `open-seo-selfhost`
  ya usaba 2, así que sumar los 2 de `open-seo` (neslead) rebasaba el tope. `open-seo-selfhost`
  no es el problema — sus 2 crons siguen contando contra el tope igual que antes, pero se
  quedan porque ya estaban reconciliados y funcionando; el gate solo evita que `neslead` sume
  2 más.

El plan del proyecto (`task-7-brief.md`, restricciones globales) dice explícitamente: fases 0 y
1 en plan gratis, Workers Paid recién antes de la Tarea 10. Sin este atajo, la etapa de
staging de la Tarea 7 no podía desplegarse.

**Qué se pierde mientras tanto:**

- `open-seo-audit`: sin el límite de 300s de CPU, el worker corre con el límite por defecto del
  plan gratis para los pasos del workflow de auditoría que procesan lotes grandes de HTML —
  puede fallar por CPU en sitios grandes donde antes no fallaba.
- `open-seo` (neslead): sin cron triggers, el rank tracking programado (`*/5 * * * *`) no corre
  solo — hay que disparar los checks a mano. Tampoco corre el GC diario de `OAUTH_KV`
  (`17 3 * * *`), así que las entradas vencidas se acumulan sin limpiarse.
- Nada de esto afecta la puerta de la fase 1 (Tarea 7): el login propio, el registro por
  invitación y el keyword research a demanda no dependen de crons ni del límite de CPU.

**Cómo revertir:** activar Cloudflare Workers Paid en esta cuenta y agregar
`WORKERS_PAID_PLAN=true` a `.env.preview` (y a cualquier otro archivo de entorno de una etapa
que no sea prod que deba tener el límite y los crons), luego redesplegar esa etapa. El código de
`alchemy.run.ts` no necesita tocarse: el flag ya restaura el comportamiento completo. Si más
adelante se decide que todas las etapas correrán siempre sobre plan pago, se puede simplificar
`alchemy.run.ts` quitando el flag y volviendo a la condición original (solo excluir
`cloudflare_access`) — en ese punto esta entrada se borra.

## Login social de Google vuelto opcional en modo hosted (T7)

**Qué se cambió:** en `src/lib/auth.ts`, `getGoogleSocialProviderConfig()` devuelve
`undefined` (en vez de lanzar) cuando faltan `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`;
`getSocialProviders()` omite la clave `google` del objeto de proveedores cuando eso pasa; y
`hasHostedAuthConfig()` ya no exige Google como parte del arranque. Turnstile y el correo
propio siguen siendo obligatorios, sin tocar.

**Por qué:** el código de upstream exigía Google de forma incondicional en modo `hosted`, sin
bandera para desactivarlo. El diseño aprobado del modo hosted es "correo y contraseña,
verificación, organizaciones, miembros, invitaciones, claves de API, Turnstile" — no menciona
Google en ningún lado. Los clientes son negocios dominicanos que entran con correo y
contraseña; el login social no está vendido ni prometido, y exigirlo hubiera obligado a pasar
por la consola de Google Cloud y su verificación de marca solo para poder desplegar una etapa
de staging.

**No es deuda en el sentido de "hay que deshacerlo"** — es la decisión de producto correcta,
tomada explícitamente. Se documenta aquí para que quede claro que la ausencia de Google no es
un descuido si alguien lo nota más adelante.

**Cómo reactivar el login con Google** (si algún día se decide venderlo): crear un cliente
OAuth en Google Cloud Console (tipo "Web application", URI de redirección
`https://<host-de-la-etapa>/api/auth/callback/google`) y agregar `GOOGLE_CLIENT_ID` y
`GOOGLE_CLIENT_SECRET` al archivo de entorno de esa etapa. No hace falta tocar
`src/lib/auth.ts`: en cuanto las dos variables estén presentes, `getGoogleSocialProviderConfig()`
vuelve a devolver la configuración completa y el proveedor aparece de nuevo, igual que antes
de este cambio.

## Agente de IA (MCP + Sam) apagado por bandera, se retoma como asistente propio (T4b)

**Qué se apagó:** con `AI_AGENT_ENABLED=false`, tres superficies desaparecen: la tarjeta
"Connect your AI agent" del tablero, la sección "AI & MCP" del menú lateral (y su página en
`/ai`, que además devuelve 404 si se visita la URL directamente), y la pestaña "Chat" del
proyecto con el agente "Sam" (`/p/:id/sam`, también con 404 directo). El paso "mcp" del
checklist de onboarding del tablero también desaparece del todo (no se marca "listo": se
quita de la lista, porque su copy nombra la marca ajena).

**Por qué:** son las tres superficies que le ofrecen a un cliente conectar su propio agente de
IA (Claude Code, Codex, Hermes) directamente al servidor MCP del producto — lo que le permite
sacar datos sin pasar por la interfaz que vendemos. No es solo estética: es un camino que
compite con el producto. Se apaga mientras no hay una versión propia que valga la pena vender.

**Qué se pierde mientras tanto:** ningún cliente puede conectar un agente externo ni usar el
chat "Sam" dentro del proyecto. Desde el 2026-11-30 la bandera también cierra `/mcp`, su OAuth
y `/agents/**` en el servidor (ver "Agente apagado también en el servidor", arriba); el código
de `src/server/mcp/*` sigue sin tocar.

**Plan a futuro (decisión de Neudys, 2026-09-04):** no se borra el código. Cuando se retome,
la idea es un asistente de IA propio (sin nombrar Claude/Codex/Hermes/MCP en la interfaz), con
el costo de las consultas atado a los créditos del plan del cliente en vez de ser gratis o
requerir su propia cuenta de agente. Falta diseñar esa parte de facturación antes de reactivar
la bandera en producción.

**Cómo reactivar:** quitar `AI_AGENT_ENABLED=false` del archivo de entorno de esa etapa (o
ponerlo en `true`). No hace falta tocar código: `src/routes/_app/ai.tsx`,
`src/routes/_project/p/$projectId/sam.tsx`, `src/client/navigation/items.ts`,
`src/client/components/Sidebar.tsx`, `src/client/features/dashboard/DashboardPage.tsx` y
`src/client/features/dashboard/dashboardSteps.ts` ya vuelven a mostrar todo tal como estaba
antes de este cambio.

**Asimetría conocida entre `/ai` y `/p/:id/sam` (revisión de la ronda 1, no corregida):**
las dos rutas usan el mismo `beforeLoad` con `notFound()`, pero no bloquean de la misma
manera. `/ai` cuelga de `_app`, que sí renderiza en el servidor: con `AI_AGENT_ENABLED=false`
el servidor devuelve un 404 real, antes de que llegue nada al navegador. `/p/:id/sam` cuelga
de `_project/p/$projectId/route.tsx`, que tiene `ssr: false` a propósito (motivo ajeno a esta
tarea: datos de cuenta con caché a nivel de módulo — ver el comentario de ese archivo). Sin
SSR en ese árbol, el `beforeLoad` solo corre en el cliente, así que el bloqueo pasa después de
hidratar, no como un 404 de servidor. La revisión en vivo confirmó que **no hay fuga de
contenido** — `beforeLoad` corre antes de montar `SamChat`, igual con o sin SSR — solo cambia
el mecanismo (código de estado HTTP real vs. componente 404 del router tras hidratar). Igualar
las dos exigiría tocar `ssr: false` en `_project/p/$projectId/route.tsx`, una decisión de otro
motivo y fuera de esta tarea; no se toca mientras no haga falta.

## Fuga conocida del test de marca: lo que le dice el sistema al agente

**Detectado el 2026-09-06 por la revisión de la Tarea 4d. No es un defecto de hoy; es una
trampa para el día que se active el asistente propio.**

`src/client/marca.test.ts` solo escanea la interfaz (`src/client/**`, `src/routes/**`). No
mira el servidor. Y en `src/server/features/sam/samSystemPrompt.ts` las instrucciones que se
le dan al modelo dicen literalmente _"You are SAM, the SEO agent inside OpenSEO"_, nombran esa
marca cuatro veces más, y en otro punto le indican sugerir el correo del autor de upstream.

Hoy no sale a ningún cliente porque `AI_AGENT_ENABLED=false` y el chat está bloqueado por
ruta. **Pero si un cliente le preguntara al asistente "¿qué eres?", contestaría con la marca
ajena, y el test no se enteraría**: no es una cadena de la interfaz, es texto que el modelo
repite.

**Qué hacer:** Neudys decidió (2026-09-04) apagar el chat ahora y **retomarlo más adelante
como asistente propio**, con el gasto atado a los créditos del plan del cliente. Cuando llegue
esa tarea, **reescribir el prompt del sistema es el primer paso, antes de tocar la interfaz**.
Y valorar entonces si el test de marca debe cubrir también `src/server/features/*/prompt*`.

## Otras fugas conocidas del test de marca

- **Solo escanea `.ts`, `.tsx` y `.css`.** Los documentos legales (`src/client/features/legal/
*.md`) son visibles al cliente y hoy quedan fuera del escaneo. Están limpios porque se
  escribieron desde cero, pero si alguien les mete marca ajena, el test no lo ve. Ampliar las
  extensiones cuando se toque esa área.
- **No detecta texto partido**: `"Open" + "SEO"` o una constante importada por nombre no
  contienen la subcadena que busca.
- **Una excepción de la lista blanca puede quedar obsoleta** si cambia la bandera que la
  justifica, sin que nada avise.

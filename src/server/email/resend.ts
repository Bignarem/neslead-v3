import { getOptionalEnvValue } from "@/server/lib/runtime-env";

// Remitente propio de correo transaccional (T6b). Sustituye a loops.ts para
// que ningún correo que ve el destinatario lleve el nombre de un proveedor
// externo: la marca blanca es regla dura del proyecto. Verificación, reseteo e
// invitación salen de aquí. loops.ts sigue en uso por upstream (el contacto
// del alta en auth.ts, product-updates, las bajas y los correos de primera
// auditoría), pero el worker ya no recibe ninguna LOOPS_* (dataEnv de
// deploy/alchemy/alchemy.run.ts), así que esos caminos no envían nada.
const RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "neslead <no-reply@neslead.com>";
const BRAND_COLOR = "#6D4AFF";

// Los nombres de la persona y de la organización los escribe el cliente.
function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function hasResendEmailConfig(): Promise<boolean> {
  return Boolean(await getOptionalEnvValue("RESEND_API_KEY"));
}

async function sendResendEmail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  const apiKey = await getOptionalEnvValue("RESEND_API_KEY");

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is required in hosted mode");
  }

  const from = (await getOptionalEnvValue("RESEND_FROM")) ?? DEFAULT_FROM;

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ from, to, subject, html }),
    // Mismo timeout que usaba loops.ts: sin esto, un fetch colgado a la API
    // de Resend consume tiempo de CPU facturado en el Worker sin límite y
    // deja al usuario esperando sin respuesta.
    signal: AbortSignal.timeout(10_000),
  });

  if (response.ok) {
    return;
  }

  const errorBody = await response.text();
  throw new Error(
    `Failed to send email via Resend (${response.status}): ${errorBody}`,
  );
}

// Sobrio, una sola columna, sin imágenes externas: saludo, una frase de qué
// es, un botón (enlace con estilo en línea) y el enlace en texto plano debajo
// para quien no vea el botón.
function renderEmail({
  intro,
  buttonLabel,
  url,
}: {
  intro: string;
  buttonLabel: string;
  url: string;
}) {
  // Light only: mail apps in dark mode otherwise recolour the text and leave
  // the button label dark on the brand colour.
  return `<!doctype html>
<html><head>
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light only">
  <style>:root { color-scheme: light only; supported-color-schemes: light only; }</style>
</head><body style="margin: 0; background-color: #ffffff;">
<div style="font-family: -apple-system, Helvetica, Arial, sans-serif; color: #1a1a1a; background-color: #ffffff; max-width: 480px; margin: 0 auto; padding: 24px;">
  <p>Hola,</p>
  <p>${intro}</p>
  <p style="text-align: center; margin: 32px 0;">
    <a href="${url}" style="background-color: ${BRAND_COLOR}; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block; font-weight: bold;"><span style="color: #ffffff;">${buttonLabel}</span></a>
  </p>
  <p>Si el botón no funciona, copia y pega este enlace en tu navegador:</p>
  <p><a href="${url}">${url}</a></p>
  <p>— El equipo de neslead</p>
</div>
</body></html>`;
}

export async function sendHostedVerificationEmail({
  email,
  confirmationUrl,
}: {
  email: string;
  confirmationUrl: string;
}) {
  await sendResendEmail({
    to: email,
    subject: "Confirma tu correo en neslead",
    html: renderEmail({
      intro: "Confirma tu correo para activar tu cuenta de neslead.",
      buttonLabel: "Confirmar correo",
      url: confirmationUrl,
    }),
  });
}

export async function sendHostedInvitationEmail({
  email,
  inviteUrl,
  organizationName,
  inviterName,
  inviterEmail,
}: {
  email: string;
  inviteUrl: string;
  organizationName: string;
  inviterName: string;
  inviterEmail: string;
}) {
  await sendResendEmail({
    to: email,
    subject: "Te invitaron a neslead",
    html: renderEmail({
      intro: `${escapeHtml(inviterName)} (${escapeHtml(inviterEmail)}) te invitó a unirte a ${escapeHtml(organizationName)} en neslead.`,
      buttonLabel: "Aceptar invitación",
      url: inviteUrl,
    }),
  });
}

export async function sendHostedPasswordResetEmail({
  email,
  resetUrl,
}: {
  email: string;
  resetUrl: string;
}) {
  await sendResendEmail({
    to: email,
    subject: "Restablece tu contraseña de neslead",
    html: renderEmail({
      intro:
        "Recibimos una solicitud para restablecer tu contraseña de neslead.",
      buttonLabel: "Restablecer contraseña",
      url: resetUrl,
    }),
  });
}

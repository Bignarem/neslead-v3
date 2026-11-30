import { ACCOUNT_DELETION_SCHEDULED_ERROR } from "@/shared/account-deletion";
import { CHATGPT_EMAIL_NOT_VERIFIED_CODE } from "@/shared/chatgpt-sign-in";
import { SIGN_UP_EMAIL_REFUSED_CODE } from "@/shared/sign-up-email";

/**
 * Plain-language copy for OAuth failures, shared by the connect-surface
 * inline alert (GoogleLinkErrorAlert) and the /auth-error fallback page.
 * `code` is the `error` query param on the redirect: the provider's own error
 * code (access_denied), or one set by googleOAuth.ts / Better Auth.
 *
 * `providerLabel` ("Search Console" / "Google Analytics") is set when the
 * failure came from a connect flow; without it the copy reads as a sign-in
 * failure. The error page can't tell a Google sign-in from a ChatGPT one, so
 * that copy names neither.
 */
export function googleAuthErrorCopy(
  code: string,
  providerLabel?: string,
): { title: string; description: string } {
  const what = providerLabel
    ? `La conexión con ${providerLabel}`
    : "El inicio de sesión";
  const provider = providerLabel
    ? "Google"
    : "el proveedor de inicio de sesión";

  switch (code) {
    case ACCOUNT_DELETION_SCHEDULED_ERROR:
      return {
        title: "Esta cuenta se está eliminando",
        description:
          "Pediste eliminar esta cuenta, así que ya no se puede iniciar sesión en ella. Para conservarla, escribe a info@nesweb.net antes de la fecha de eliminación.",
      };
    // Sign-in with Google or ChatGPT reached an existing account it may not
    // be attached to: the provider hasn't verified the email, or the account
    // never confirmed its own.
    case "account_not_linked":
      return {
        title: "Este correo ya tiene una cuenta",
        description:
          "Inicia sesión como lo hiciste antes. Si usaste correo y contraseña y nunca confirmaste tu correo, confírmalo primero.",
      };
    case CHATGPT_EMAIL_NOT_VERIFIED_CODE:
      return {
        title: "Primero verifica tu correo en ChatGPT",
        description:
          "Tu correo en ChatGPT no está verificado, así que no podemos crear una cuenta de neslead con él. Verifícalo en ChatGPT o regístrate con Google o con tu correo.",
      };
    case SIGN_UP_EMAIL_REFUSED_CODE:
      return {
        title: "No podemos aceptar ese correo",
        description: "Regístrate con otro correo.",
      };
    case "state_mismatch":
      return {
        title: `${what} no terminó`,
        description:
          "El intento expiró o se interrumpió. Vuelve a intentarlo en una sola pestaña del navegador y completa los pasos en menos de 10 minutos. Si sigue pasando, revisa que tu navegador permita cookies para este sitio.",
      };
    case "access_denied":
      return {
        title: `${what} se canceló`,
        description:
          "Se cerró o se rechazó la pantalla de permisos. Vuelve a intentarlo cuando quieras.",
      };
    case "scope_not_granted":
      return {
        title: `${what}: falta un permiso`,
        description: `neslead no obtuvo acceso a tus datos de ${providerLabel ?? "Google"} porque quedó sin marcar una casilla en la pantalla de permisos de Google. Vuelve a intentarlo y marca todas las casillas antes de continuar.`,
      };
    case "connection_save_failed":
      return {
        title: `${what} no terminó`,
        description:
          "No pudimos guardar la conexión. Vuelve a intentarlo; si el problema sigue, contacta a soporte.",
      };
    default:
      return {
        title: `${what} no terminó`,
        description: `Algo salió mal al comunicarnos con ${provider}. Vuelve a intentarlo; si el problema sigue, contacta a soporte.`,
      };
  }
}

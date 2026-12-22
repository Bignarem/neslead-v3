import { createFileRoute, notFound } from "@tanstack/react-router";
import {
  CommandBlock,
  helpLinkClassName,
  SecretHelpPage,
} from "@/client/features/help/SecretHelpPage";
import { pageHead } from "@/client/lib/pageHead";
import { isHostedClientAuthMode } from "@/lib/auth-mode";

const DATAFORSEO_API_ACCESS_URL = "https://app.dataforseo.com/api-access";
const TREG_URL = "https://treg.to";

export const Route = createFileRoute("/_app/help/dataforseo-api-key")({
  // neslead: operator help for a self-hosted install; hosted customers never
  // set these keys.
  beforeLoad: () => {
    if (isHostedClientAuthMode()) throw notFound();
  },
  head: () => pageHead("Clave de API de datos SEO"),
  component: DataforseoApiKeyHelpPage,
});

function DataforseoApiKeyHelpPage() {
  const requestStep = (
    <li>
      Ve a{" "}
      <a
        className={helpLinkClassName}
        href={DATAFORSEO_API_ACCESS_URL}
        target="_blank"
        rel="noreferrer"
      >
        el panel de acceso del proveedor
      </a>{" "}
      y solicita las credenciales de API por correo.
    </li>
  );
  const encodeStep = (
    <li>
      Codifica en base64 tu usuario y contraseña de API del proveedor de datos
      SEO con este formato:
      <CommandBlock command="printf '%s' 'YOUR_LOGIN:YOUR_PASSWORD' | base64" />
    </li>
  );
  return (
    <SecretHelpPage
      title="Configura tu clave de API de datos SEO"
      intro={
        <>
          Hace falta el secreto <code>DATAFORSEO_API_KEY</code> antes de que
          funcionen las búsquedas de palabras clave, dominios y datos SEO.
        </>
      }
      everyAppIntro="Los datos de palabras clave, dominios, backlinks y posiciones vienen del proveedor de datos SEO. El gateway guarda la clave una sola vez para todas las apps."
      secretName="DATAFORSEO_API_KEY"
      steps={
        <>
          {requestStep}
          {encodeStep}
          <li>
            Guarda el resultado como el secreto <code>DATAFORSEO_API_KEY</code>{" "}
            en tu entorno.
          </li>
        </>
      }
      everyAppSteps={
        <>
          {requestStep}
          {encodeStep}
          <li>
            Una persona con rol de propietario o administrador corre esto desde
            el repositorio del gateway y pega el valor:
            <CommandBlock command="pnpm everyapp secret set DATAFORSEO_API_KEY" />
          </li>
          <li>Recarga la app: usará la clave en la siguiente petición.</li>
          <li>
            ¿No tienes cuenta con el proveedor? Crea un equipo en{" "}
            <a
              className={helpLinkClassName}
              href={TREG_URL}
              target="_blank"
              rel="noreferrer"
            >
              treg
            </a>
            , que vende consultas al proveedor con saldo prepagado, y configura
            su token de API en su lugar:
            <CommandBlock command="pnpm everyapp secret set TREG_API_TOKEN" />
          </li>
        </>
      }
      dashboardPasteStep="Pega el valor en base64 del comando de la terminal de arriba y guarda."
      terminalPromptHint={
        <>
          Usa el valor en base64 de <code>login:password</code> cuando se te
          pida.
        </>
      }
    />
  );
}

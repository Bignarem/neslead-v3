import { createFileRoute } from "@tanstack/react-router";
import { CopyButton } from "@/client/components/CopyButton";
import { PageHeader } from "@/client/components/PageHeader";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/ui/card";
import { pageHead } from "@/client/lib/pageHead";

const SUPPORT_EMAIL = "info@nesweb.net";
const WHATSAPP_NUMBER = "+1 (849) 278-5097";
const WHATSAPP_URL = "https://wa.me/18492785097";

export const Route = createFileRoute("/_app/support")({
  head: () => pageHead("Soporte"),
  component: SupportPage,
});

function SupportPage() {
  return (
    <div className="h-full overflow-auto px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <PageHeader
          title="Soporte"
          description="Escríbenos si algo no funciona o tienes una duda."
        />

        <div className="space-y-3">
          <SupportLinkCard
            href={WHATSAPP_URL}
            title="WhatsApp"
            description="La vía más directa para reportar un problema o resolver una duda."
            cta={WHATSAPP_NUMBER}
          />

          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Correo</h2>
              </CardTitle>
              <CardDescription>
                Alternativa si no usas WhatsApp.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CopyButton
                value={SUPPORT_EMAIL}
                label={SUPPORT_EMAIL}
                successMessage="Correo copiado"
                size="sm"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SupportLinkCard({
  href,
  title,
  description,
  cta,
}: {
  href: string;
  title: string;
  description: string;
  cta: string;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="group block">
      <Card className="transition-colors group-hover:border-foreground/20">
        <CardHeader>
          <CardTitle>
            <h2>{title}</h2>
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="font-medium">
          {cta} <span aria-hidden="true">&rarr;</span>
        </CardContent>
      </Card>
    </a>
  );
}

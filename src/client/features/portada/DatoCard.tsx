import { Card, CardContent } from "@/client/components/ui/card";

export function DatoCard({
  valor,
  etiqueta,
  detalle,
}: {
  valor: string;
  etiqueta: string;
  detalle?: string | null;
}) {
  return (
    <Card>
      <CardContent className="space-y-1">
        <p className="text-3xl font-semibold text-primary">{valor}</p>
        <p className="text-sm text-muted-foreground">{etiqueta}</p>
        {detalle && <p className="text-xs text-muted-foreground">{detalle}</p>}
      </CardContent>
    </Card>
  );
}

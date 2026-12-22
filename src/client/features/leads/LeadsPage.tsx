import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Users } from "lucide-react";
import { changeLeadStatus, listLeads } from "@/serverFunctions/leads";
import { changeLeadStatusInputSchema } from "@/types/schemas/leads";
import { CardShell } from "@/client/components/CardShell";
import { EmptyState } from "@/client/components/EmptyState";
import { DataTableToolbar } from "@/client/components/table/DataTableToolbar";
import { Alert, AlertDescription } from "@/client/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import { Skeleton } from "@/client/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/ui/table";
import { getLeadsErrorMessage } from "@/client/features/leads/mensajes";
import { NuevoLeadForm } from "@/client/features/leads/NuevoLeadForm";

// Derivado del esquema zod (fuente única junto con LeadService.ESTADOS en el
// servidor) para que un estado nuevo no haya que añadirlo también aquí.
const ESTADOS = changeLeadStatusInputSchema.shape.status.options;
type Estado = (typeof ESTADOS)[number];

const ESTADO_ETIQUETA: Record<Estado, string> = {
  nuevo: "Nuevo",
  contactado: "Contactado",
  cotizado: "Cotizado",
  ganado: "Ganado",
  perdido: "Perdido",
};

const ESTADO_ITEMS = ESTADOS.map((estado) => ({
  value: estado,
  label: ESTADO_ETIQUETA[estado],
}));

// Canales de captura tal como llegan de LeadService.create; "manual" es lo
// que escribe este mismo formulario.
const ORIGEN_ETIQUETA: Record<string, string> = {
  widget: "Sitio web",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  formulario: "Formulario",
  manual: "Manual",
};

export function LeadsPage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();

  const leadsQuery = useQuery({
    queryKey: ["leads", projectId],
    queryFn: () => listLeads({ data: { projectId } }),
  });

  const cambiarEstado = useMutation({
    mutationFn: (input: { leadId: string; status: Estado }) =>
      changeLeadStatus({ data: { projectId, ...input } }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["leads", projectId] }),
    onError: (error) => toast.error(getLeadsErrorMessage(error)),
  });

  const leads = leadsQuery.data ?? [];

  return (
    <div className="px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-8">
      <div className="mx-auto max-w-5xl space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">Leads</h1>
          <p className="text-sm text-muted-foreground">
            Contactos que han llegado por los canales del proyecto, más los que
            añadas a mano.
          </p>
        </div>

        <CardShell title="Añadir lead">
          <NuevoLeadForm projectId={projectId} />
        </CardShell>

        <TableCard>
          <DataTableToolbar>
            <h2 className="text-sm font-semibold">Todos los leads</h2>
          </DataTableToolbar>
          {leadsQuery.isError ? (
            <div className="p-4">
              <Alert variant="destructive">
                <AlertDescription>
                  {getLeadsErrorMessage(leadsQuery.error)}
                </AlertDescription>
              </Alert>
            </div>
          ) : leadsQuery.isPending ? (
            <div className="space-y-4 px-4 py-4" aria-busy>
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-72" />
                </div>
              ))}
            </div>
          ) : leads.length === 0 ? (
            <EmptyState
              variant="plain"
              icon={Users}
              title="Todavía no hay leads en este proyecto"
              description="Añade el primero con el formulario de arriba, o espera a que lleguen por los canales conectados."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead>Origen</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Recibido</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id}>
                    <TableCell>{lead.name ?? "Sin nombre"}</TableCell>
                    <TableCell>
                      {[lead.phone, lead.email].filter(Boolean).join(" · ") ||
                        "—"}
                    </TableCell>
                    <TableCell>
                      {ORIGEN_ETIQUETA[lead.source] ?? lead.source}
                    </TableCell>
                    <TableCell>
                      <Select
                        items={ESTADO_ITEMS}
                        value={lead.status}
                        disabled={cambiarEstado.isPending}
                        onValueChange={(value) => {
                          const status = ESTADOS.find(
                            (estado) => estado === value,
                          );
                          if (status) {
                            cambiarEstado.mutate({ leadId: lead.id, status });
                          }
                        }}
                      >
                        <SelectTrigger
                          size="sm"
                          className="w-32"
                          aria-label="Estado"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ESTADO_ITEMS.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      {new Date(lead.createdAt).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      </div>
    </div>
  );
}

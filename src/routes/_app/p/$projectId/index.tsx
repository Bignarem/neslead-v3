import { createFileRoute } from "@tanstack/react-router";
import { PortadaPage } from "@/client/features/portada/PortadaPage";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/p/$projectId/")({
  head: () => pageHead("Inicio"),
  component: PortadaRoute,
});

function PortadaRoute() {
  const { projectId } = Route.useParams();
  return <PortadaPage projectId={projectId} />;
}

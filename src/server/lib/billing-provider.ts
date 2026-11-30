import {
  getOptionalEnvValue,
  isHostedServerAuthMode,
} from "@/server/lib/runtime-env";

export type BillingProvider = "none" | "autumn";

// Cobro de créditos. "none" ejecuta las consultas sin medir (equivale al
// comportamiento self-host). "autumn" conserva el flujo de upstream. La fase 6
// añade "nes" con el libro de créditos propio.
export async function getBillingProvider(): Promise<BillingProvider> {
  const raw = (await getOptionalEnvValue("BILLING_PROVIDER"))?.trim();
  if (!raw || raw === "none") return "none";
  if (raw === "autumn") return "autumn";
  throw new Error(
    `Unsupported BILLING_PROVIDER "${raw}". Expected "none" or "autumn".`,
  );
}

// El cobro está activo solo en hosted con Autumn. Los gates de upstream usan
// este predicado donde preguntaban isHostedServerAuthMode() para cobrar: con
// "none", hosted se comporta como self-host (todo se permite, nada se mide).
export async function isBillingActive(): Promise<boolean> {
  return (
    (await isHostedServerAuthMode()) &&
    (await getBillingProvider()) === "autumn"
  );
}

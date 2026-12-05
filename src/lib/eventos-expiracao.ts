import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";

/** Data atual no fuso de Brasília (YYYY-MM-DD). */
export function getTodayBrazilIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/** Retorna true quando a data atual (Brasil) é maior que a data do evento. */
export function isEventoExpirado(isoDate: string): boolean {
  return getTodayBrazilIso() > isoDate.slice(0, 10);
}

/**
 * Atualiza no Supabase todos os eventos cuja data já passou (`data < hoje`)
 * marcando `feito = true`, independente de terem sido pagos.
 */
export async function syncEventosExpirados(): Promise<void> {
  if (!isSupabaseAdminConfigured) return;
  try {
    const admin = createAdminClient();
    const today = getTodayBrazilIso();
    await admin
      .from("eventos")
      .update({ feito: true })
      .lt("data", today)
      .eq("feito", false);
  } catch {
    // Falha silenciosa para não interromper renderização
  }
}

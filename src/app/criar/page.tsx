import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/AppShell";
import { CreateEventoForm } from "./CreateEventoForm";
import type { Estabelecimento } from "@/lib/types";

export default async function CriarEventoPage() {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("estabelecimentos")
    .select("*, cortesias(*)")
    .eq("ativo", true)
    .order("nome", { ascending: true });

  const estabelecimentos = ((data ?? []) as Estabelecimento[]).map((e) => ({
    ...e,
    cortesias: (e.cortesias ?? []).filter((c) => c.ativa),
  }));

  return (
    <AppShell profile={profile}>
      <CreateEventoForm estabelecimentos={estabelecimentos} />
    </AppShell>
  );
}

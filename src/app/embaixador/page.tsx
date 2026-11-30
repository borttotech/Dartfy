import { requireEmbaixadorProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/AppShell";
import { EmbaixadorPanel } from "./EmbaixadorPanel";
import type { Estabelecimento } from "@/lib/types";

export default async function EmbaixadorPage() {
  const profile = await requireEmbaixadorProfile();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("estabelecimentos")
    .select("*, cortesias(*)")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <AppShell profile={profile}>
      <EmbaixadorPanel estabelecimentos={(data ?? []) as Estabelecimento[]} />
    </AppShell>
  );
}

import { requireEstabelecimentoProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { syncEventosExpirados } from "@/lib/eventos-expiracao";
import { AppShell } from "@/components/layout/AppShell";
import { EstabelecimentoPanel } from "./EstabelecimentoPanel";

export default async function EstabelecimentoPage() {
  const profile = await requireEstabelecimentoProfile();
  await syncEventosExpirados();
  const db = isSupabaseAdminConfigured ? createAdminClient() : await createServerSupabaseClient();

  if (!profile.estabelecimento_id) {
    return (
      <AppShell profile={profile}>
        <div className="glass-card rounded-3xl p-6 text-center">
          <h1 className="font-display text-lg font-bold text-white">
            Conta sem estabelecimento vinculado
          </h1>
          <p className="mt-2 text-xs text-white/70">
            Peça ao administrador do Dartfy para vincular seu usuário ao estabelecimento
            correspondente (`estabelecimento_id`).
          </p>
        </div>
      </AppShell>
    );
  }

  const { data: est } = await db
    .from("estabelecimentos")
    .select("id, nome, tipo, bairro, cidade")
    .eq("id", profile.estabelecimento_id)
    .maybeSingle();

  const { data: eventosRaw } = await db
    .from("eventos")
    .select(
      `
      id,
      data,
      hora,
      pago,
      feito,
      host:users!eventos_host_id_fkey (nome),
      convidados:evento_convidados (id, qr_usado)
    `,
    )
    .eq("estabelecimento_id", profile.estabelecimento_id)
    .order("data", { ascending: false })
    .limit(50);

  const eventos = (eventosRaw ?? []).map((ev) => {
    const hostObj = Array.isArray(ev.host) ? ev.host[0] : ev.host;
    const convs = (ev.convidados ?? []) as Array<{ id: string; qr_usado: boolean }>;
    return {
      id: ev.id as string,
      data: ev.data as string,
      hora: ev.hora as string,
      pago: Boolean(ev.pago),
      feito: Boolean(ev.feito),
      hostNome: (hostObj?.nome as string) ?? "Host",
      totalConvidados: convs.length,
      totalResgatados: convs.filter((c) => c.qr_usado).length,
    };
  });

  return (
    <AppShell profile={profile}>
      <EstabelecimentoPanel
        estabelecimentoNome={est?.nome ?? "Meu Estabelecimento"}
        estabelecimentoLocal={est ? `${est.tipo} · ${est.bairro}, ${est.cidade}` : ""}
        eventos={eventos}
      />
    </AppShell>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AppShell } from "@/components/layout/AppShell";
import { InviteAcceptCard } from "@/components/eventos/InviteAcceptCard";
import { isEventoExpirado, syncEventosExpirados } from "@/lib/eventos-expiracao";
import { formatEventDate, formatEventTime } from "@/lib/format";
import type { PublicInviteData } from "@/lib/types";

interface ConvitePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ConvitePage({ searchParams }: ConvitePageProps) {
  const params = await searchParams;
  const rawInv = params.Invitation ?? params.invitation;
  const inviteCode = (Array.isArray(rawInv) ? rawInv[0] : rawInv)?.slice(0, 8).toUpperCase();

  if (!inviteCode) {
    redirect("/");
  }

  await syncEventosExpirados();
  const profile = await getCurrentProfile();
  let inviteData: PublicInviteData | null = null;

  if (isSupabaseConfigured) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase.rpc("get_evento_por_codigo", { p_code: inviteCode });
    if (data) {
      const parsed = data as PublicInviteData;
      inviteData = {
        ...parsed,
        feito: Boolean(parsed.feito) || isEventoExpirado(parsed.data),
      };
    }
  }

  if (!inviteData) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="glass-card rounded-3xl p-6">
          <h1 className="font-display text-lg font-bold text-white">Convite não encontrado</h1>
          <p className="mt-2 text-xs text-white/75">
            O código <strong>{inviteCode}</strong> não existe ou foi substituído após uma edição do
            organizador.
          </p>
          <Link href="/" className="btn-neon-pink mt-5 inline-flex rounded-2xl px-5 py-3 text-sm">
            Voltar para o Dartfy
          </Link>
        </div>
      </main>
    );
  }

  // Logado -> exibe tela completa de aceite do convite
  if (profile) {
    return (
      <AppShell profile={profile}>
        <InviteAcceptCard invite={inviteData} currentUserId={profile.id} />
      </AppShell>
    );
  }

  // Não logado -> exibe preview do convite e botão dedicado para /entrar?Invitation=<code>
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <div className="space-y-5">
        <div className="flex justify-center">
          <img
            src="/brand/app-type.png"
            alt="Dartfy"
            className="h-11 w-auto object-contain"
          />
        </div>

        <div className="glass-card-neon rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-[#ff2d95]/20 px-3 py-1 text-xs font-bold text-[#ff2d95]">
              Convite de {inviteData.host.nome}
            </span>
            <span className="text-xs font-bold text-[#00e5ff]">
              {formatEventDate(inviteData.data)} · {formatEventTime(inviteData.hora)}
            </span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-extrabold text-white">
            {inviteData.estabelecimento.nome}
          </h1>
          <p className="mt-1 text-xs text-white/75">
            {inviteData.estabelecimento.tipo} · {inviteData.estabelecimento.endereco},{" "}
            {inviteData.estabelecimento.bairro} — {inviteData.estabelecimento.cidade}/
            {inviteData.estabelecimento.uf}
          </p>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-white/80">
            <span>{inviteData.convidados.length} confirmado(s)</span>
            <span>{inviteData.cortesias.length} cortesia(s) no local</span>
          </div>

          {inviteData.feito ? (
            <div className="mt-5 rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-center text-xs text-rose-200">
              Este evento já aconteceu e o link de convite foi desabilitado.
            </div>
          ) : (
            <Link
              href={`/entrar?Invitation=${inviteData.invite_code}`}
              className="btn-neon-pink mt-5 flex w-full items-center justify-center rounded-2xl px-4 py-4 text-sm"
            >
              Entrar com WhatsApp para Aceitar
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}

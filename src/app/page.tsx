import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AppShell } from "@/components/layout/AppShell";
import { SmartLinkGate } from "@/components/auth/SmartLinkGate";
import { InviteAcceptCard } from "@/components/eventos/InviteAcceptCard";
import { formatEventDate, formatEventTime } from "@/lib/format";
import type { PublicInviteData } from "@/lib/types";

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(val: string | string[] | undefined): string | undefined {
  if (Array.isArray(val)) return val[0];
  return val;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const signUpParam = firstParam(params.SignUp ?? params.signup);
  const invitationParam = firstParam(params.Invitation ?? params.invitation);
  const signUpInvitationParam = firstParam(params.SignUpInvitation ?? params.signupinvitation);

  const profile = await getCurrentProfile();
  const supabase = isSupabaseConfigured ? await createServerSupabaseClient() : null;

  // Resolve código de convite (seja de ?Invitation= ou dos últimos 8 dígitos de ?SignUpInvitation=)
  let inviteCode: string | undefined;
  let prefilledWhatsApp: string | undefined;
  let gateMode: "home" | "signup" | "invitation" | "signup_invitation" = "home";

  if (signUpInvitationParam && signUpInvitationParam.length >= 19) {
    gateMode = "signup_invitation";
    prefilledWhatsApp = signUpInvitationParam.slice(0, 11);
    inviteCode = signUpInvitationParam.slice(11, 19).toUpperCase();
  } else if (signUpParam && signUpParam.length >= 11) {
    gateMode = "signup";
    prefilledWhatsApp = signUpParam.slice(0, 11);
  } else if (invitationParam && invitationParam.length >= 8) {
    gateMode = "invitation";
    inviteCode = invitationParam.slice(0, 8).toUpperCase();
  }

  // Busca dados públicos do convite se houver inviteCode
  let inviteData: PublicInviteData | null = null;
  if (inviteCode && supabase) {
    const { data } = await supabase.rpc("get_evento_por_codigo", { p_code: inviteCode });
    if (data) {
      inviteData = data as PublicInviteData;
    }
  }

  // Usuário NÃO logado -> exibe SmartLinkGate
  if (!profile) {
    return (
      <SmartLinkGate
        mode={gateMode}
        prefilledWhatsApp={prefilledWhatsApp}
        inviteCode={inviteCode}
        invitePreview={inviteData}
      />
    );
  }

  // Usuário LOGADO acessando ?Invitation=<8chars> -> tela de aceite do convite
  if (inviteCode) {
    return (
      <AppShell profile={profile}>
        {inviteData ? (
          <InviteAcceptCard invite={inviteData} currentUserId={profile.id} />
        ) : (
          <div className="glass-card rounded-3xl p-6 text-center">
            <h1 className="font-display text-lg font-bold text-white">Convite não encontrado</h1>
            <p className="mt-2 text-xs text-white/70">
              O código <strong>{inviteCode}</strong> não existe ou foi substituído após uma edição do
              organizador.
            </p>
            <Link
              href="/"
              className="btn-neon-pink mt-5 inline-flex rounded-2xl px-5 py-3 text-sm"
            >
              Ir para meus eventos
            </Link>
          </div>
        )}
      </AppShell>
    );
  }

  // Usuário LOGADO na Home -> Dashboard de eventos + atalhos
  const { data: participacoes } = supabase
    ? await supabase
        .from("evento_convidados")
        .select(
          `
          id,
          is_host,
          qr_usado,
          evento:eventos (
            id,
            data,
            hora,
            pago,
            feito,
            invite_code,
            estabelecimento:estabelecimentos (id, nome, tipo, bairro, cidade)
          )
        `,
        )
        .eq("user_id", profile.id)
        .order("confirmado_em", { ascending: false })
        .limit(20)
    : { data: [] };

  const eventosList = (participacoes ?? [])
    .map((p) => {
      const ev = Array.isArray(p.evento) ? p.evento[0] : p.evento;
      if (!ev) return null;
      const est = Array.isArray(ev.estabelecimento) ? ev.estabelecimento[0] : ev.estabelecimento;
      return {
        id: ev.id as string,
        data: ev.data as string,
        hora: ev.hora as string,
        pago: Boolean(ev.pago),
        feito: Boolean(ev.feito),
        isHost: Boolean(p.is_host),
        qrUsado: Boolean(p.qr_usado),
        estabelecimentoNome: (est?.nome as string) ?? "Estabelecimento",
        estabelecimentoTipo: (est?.tipo as string) ?? "Bar",
        estabelecimentoLocal: est ? `${est.bairro}, ${est.cidade}` : "",
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <AppShell profile={profile}>
      <div className="space-y-5">
        {/* Banner principal */}
        <section className="glass-card-neon rounded-3xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#00e5ff]">Olá, {profile.nome}!</p>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
                Bora marcar o próximo Meet?
              </h1>
              <p className="mt-1 text-xs text-white/75">
                Escolha o bar, mande o link no WhatsApp, feche no Pix e garanta a cortesia da galera.
              </p>
            </div>
            <img
              src="/brand/app-icon-transparent.png"
              alt="Dartfy"
              className="h-14 w-14 shrink-0 object-contain"
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link
              href="/criar"
              className="btn-neon-pink inline-flex flex-1 items-center justify-center rounded-2xl px-4 py-3 text-sm"
            >
              + Criar Novo Meet
            </Link>
            {!profile.onboarded && (
              <Link
                href="/perfil"
                className="inline-flex items-center justify-center rounded-2xl border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-4 py-3 text-xs font-bold text-[#00e5ff] hover:bg-[#00e5ff]/20"
              >
                Completar Perfil
              </Link>
            )}
          </div>
        </section>

        {/* Atalhos de Áreas Restritas */}
        {profile.status === "Estabelecimento" && (
          <Link
            href="/estabelecimento"
            className="glass-card flex items-center justify-between rounded-2xl border-[#00e5ff]/35 p-4 hover:border-[#00e5ff]"
          >
            <div>
              <p className="text-xs font-bold text-[#00e5ff]">ÁREA RESTRITA · ESTABELECIMENTO</p>
              <p className="mt-0.5 font-display text-base font-bold text-white">
                Dashboard de Eventos &amp; Leitor de QR Code
              </p>
            </div>
            <span className="text-2xl">📷</span>
          </Link>
        )}

        {profile.status === "Embaixador" && (
          <Link
            href="/embaixador"
            className="glass-card flex items-center justify-between rounded-2xl border-[#ff2d95]/35 p-4 hover:border-[#ff2d95]"
          >
            <div>
              <p className="text-xs font-bold text-[#ff2d95]">ÁREA RESTRITA · EMBAIXADOR</p>
              <p className="mt-0.5 font-display text-base font-bold text-white">
                Cadastrar Novos Estabelecimentos &amp; Cortesias
              </p>
            </div>
            <span className="text-2xl">🌟</span>
          </Link>
        )}

        {/* Meus Meets */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Meus Meets</h2>
            <span className="text-xs text-white/55">{eventosList.length} evento(s)</span>
          </div>

          {eventosList.length === 0 ? (
            <div className="glass-card rounded-3xl p-6 text-center">
              <p className="text-sm font-semibold text-white">Você ainda não participou de nenhum Meet.</p>
              <p className="mt-1 text-xs text-white/65">
                Crie o primeiro agora ou abra um link de convite recebido no WhatsApp!
              </p>
              <Link
                href="/criar"
                className="btn-neon-cyan mt-4 inline-flex rounded-2xl px-5 py-2.5 text-xs"
              >
                Criar meu primeiro Meet
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {eventosList.map((ev) => (
                <Link
                  key={ev.id}
                  href={`/eventos/${ev.id}`}
                  className="glass-card block rounded-2xl p-4 transition hover:border-[#ff2d95]/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          ev.pago
                            ? "bg-[#00f5a0]/20 text-[#00f5a0]"
                            : "bg-amber-400/20 text-amber-200"
                        }`}
                      >
                        {ev.pago ? "PAGO · QR LIBERADO" : "LISTA ABERTA"}
                      </span>
                      {ev.isHost && (
                        <span className="rounded-full bg-[#ff2d95]/20 px-2 py-0.5 text-[10px] font-bold text-[#ff2d95]">
                          HOST
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#00e5ff]">
                      {formatEventDate(ev.data)} · {formatEventTime(ev.hora)}
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-base font-bold text-white">
                    {ev.estabelecimentoNome}
                  </h3>
                  <p className="text-xs text-white/65">
                    {ev.estabelecimentoTipo} · {ev.estabelecimentoLocal}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

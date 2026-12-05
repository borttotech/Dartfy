import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import { SITE_TAGLINE } from "@/config/site";
import { AppShell } from "@/components/layout/AppShell";
import { syncEventosExpirados, isEventoExpirado } from "@/lib/eventos-expiracao";
import { formatEventDate, formatEventTime } from "@/lib/format";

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

  // Roteamento dos SmartLinks de parâmetro único para suas páginas dedicadas
  if (signUpInvitationParam && signUpInvitationParam.length >= 19) {
    redirect(`/cadastro?SignUpInvitation=${encodeURIComponent(signUpInvitationParam.slice(0, 19))}`);
  }
  if (signUpParam && signUpParam.length >= 11) {
    redirect(`/cadastro?SignUp=${encodeURIComponent(signUpParam.slice(0, 11))}`);
  }
  if (invitationParam && invitationParam.length >= 8) {
    redirect(`/convite?Invitation=${encodeURIComponent(invitationParam.slice(0, 8).toUpperCase())}`);
  }

  const profile = await getCurrentProfile();

  // PRIMEIRA PÁGINA (Visitante): Splash Screen exclusiva SEM CORTES + Slogan simplificado + botão Entrar
  if (!profile) {
    return (
      <main className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden px-3.5 py-6 min-[360px]:px-5 min-[360px]:py-8">
        {/* Splash Screen visível apenas nesta primeira página */}
        <div className="dartfy-splash-bg" aria-hidden="true" />

        <div className="relative z-20 flex flex-col items-center pt-4 text-center">
          <img
            src="/brand/app-type.png"
            alt="Dartfy"
            className="h-12 w-auto object-contain drop-shadow-[0_0_24px_rgba(255,45,149,0.6)] min-[360px]:h-14"
          />
        </div>

        <div className="relative z-20 space-y-4 pb-3 text-center">
          <div className="glass-card-neon rounded-3xl p-4 min-[360px]:p-6">
            <h1 className="font-display text-xl font-extrabold leading-tight text-white min-[360px]:text-2xl">
              Seu rolê começa aqui
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-white/85 min-[360px]:text-sm">
              {SITE_TAGLINE}
            </p>

            <Link
              href="/entrar"
              className="btn-neon-pink mt-5 flex w-full items-center justify-center rounded-2xl px-4 py-3.5 text-sm min-[360px]:text-base"
            >
              Começar com WhatsApp
            </Link>
          </div>

          <p className="text-[11px] text-white/55">Dartfy · Meet &amp; Cortesia no Bar</p>
        </div>
      </main>
    );
  }

  // Usuário LOGADO -> Dashboard de Meus Meets
  await syncEventosExpirados();
  const db = isSupabaseAdminConfigured
    ? createAdminClient()
    : isSupabaseConfigured
      ? await createServerSupabaseClient()
      : null;
  const { data: participacoes } = db
    ? await db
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
        feito: Boolean(ev.feito) || isEventoExpirado(ev.data as string),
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
        <section className="glass-card-neon rounded-3xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#00e5ff]">Olá, {profile.nome}!</p>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
                Bora marcar o próximo Meet?
              </h1>
              <p className="mt-1 text-xs text-white/80">{SITE_TAGLINE}</p>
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

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Meus Meets</h2>
            <span className="text-xs text-white/55">{eventosList.length} evento(s)</span>
          </div>

          {eventosList.length === 0 ? (
            <div className="glass-card rounded-3xl p-6 text-center">
              <p className="text-sm font-semibold text-white">
                Você ainda não participou de nenhum Meet.
              </p>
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
                          ev.feito
                            ? "bg-white/15 text-white/75"
                            : ev.pago
                              ? "bg-[#00f5a0]/20 text-[#00f5a0]"
                              : "bg-amber-400/20 text-amber-200"
                        }`}
                      >
                        {ev.feito
                          ? "ENCERRADO"
                          : ev.pago
                            ? "PAGO · QR LIBERADO"
                            : "LISTA ABERTA"}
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

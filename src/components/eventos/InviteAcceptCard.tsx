"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { acceptInviteAction } from "@/app/actions/eventos";
import { VenueLogo, getFallbackPerkPhoto } from "@/components/ui/VenueLogo";
import { formatEventDate, formatEventTime } from "@/lib/format";
import type { PublicInviteData } from "@/lib/types";

interface InviteAcceptCardProps {
  invite: PublicInviteData;
  currentUserId: string;
}

export function InviteAcceptCard({ invite, currentUserId }: InviteAcceptCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showVenueDetails, setShowVenueDetails] = useState(true);

  const alreadyConfirmed = invite.convidados.some((c) => c.user_id === currentUserId);

  function handleAccept() {
    setError(null);
    startTransition(async () => {
      const res = await acceptInviteAction(invite.invite_code);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/eventos/${res.eventoId}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="glass-card-neon rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[#ff2d95]/20 px-3 py-1 text-xs font-bold text-[#ff2d95]">
            Convite de {invite.host.nome}
          </span>
          <span className="rounded-full bg-[#00e5ff]/15 px-3 py-1 text-xs font-bold text-[#00e5ff]">
            {formatEventDate(invite.data)} · {formatEventTime(invite.hora)}
          </span>
        </div>

        <div className="mt-3 flex items-start gap-3">
          <VenueLogo
            nome={invite.estabelecimento.nome}
            logoUrl={invite.estabelecimento.logo_url}
            tipo={invite.estabelecimento.tipo}
            size="md"
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-white">
              {invite.estabelecimento.nome}
            </h1>
            <p className="mt-0.5 text-xs text-white/75">
              {invite.estabelecimento.tipo} · {invite.estabelecimento.endereco} —{" "}
              {invite.estabelecimento.bairro}, {invite.estabelecimento.cidade}/
              {invite.estabelecimento.uf}
            </p>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="mt-5">
          {invite.feito ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-center text-xs text-rose-200">
              Este evento já aconteceu e o link de convite foi desabilitado.
            </div>
          ) : alreadyConfirmed ? (
            <Link
              href={`/eventos/${invite.id}`}
              className="btn-neon-cyan flex w-full items-center justify-center rounded-2xl px-4 py-3.5 text-sm"
            >
              Você já está confirmado! Abrir Evento
            </Link>
          ) : invite.pago ? (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/15 p-3.5 text-center text-xs text-amber-100">
              Este evento já foi pago e a lista de convidados foi fechada.
            </div>
          ) : (
            <button
              type="button"
              disabled={isPending}
              onClick={handleAccept}
              className="btn-neon-pink w-full rounded-2xl px-4 py-4 text-base disabled:opacity-60"
            >
              {isPending ? "Confirmando..." : "Aceitar"}
            </button>
          )}
        </div>
      </div>

      {/* Cadastro do Estabelecimento e Cortesias disponíveis (somente consulta, sem escolha) */}
      <div className="glass-card rounded-3xl p-5">
        <button
          type="button"
          onClick={() => setShowVenueDetails((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <h2 className="font-display text-base font-bold text-white">
            Estabelecimento &amp; Cortesias Disponíveis
          </h2>
          <span className="text-xs text-[#00e5ff]">{showVenueDetails ? "Ocultar" : "Ver"}</span>
        </button>

        {showVenueDetails && (
          <div className="mt-4 space-y-4">
            <div className="rounded-2xl bg-white/5 p-3.5 text-xs text-white/80">
              <p className="font-semibold text-white">Endereço</p>
              <p className="mt-0.5">
                {invite.estabelecimento.endereco}, {invite.estabelecimento.bairro} —{" "}
                {invite.estabelecimento.cidade}/{invite.estabelecimento.uf}
              </p>
              {invite.estabelecimento.redes_sociais.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {invite.estabelecimento.redes_sociais.map((rede) => (
                    <span
                      key={rede}
                      className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-[#00e5ff]"
                    >
                      {rede}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-white/75">
                Cortesias disponíveis no local (sujeitas à disponibilidade/condição do bar):
              </p>
              {invite.cortesias.length === 0 ? (
                <p className="text-xs text-white/55">Cortesias informadas no balcão do evento.</p>
              ) : (
                invite.cortesias.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start gap-3 rounded-2xl border border-[#00f5a0]/25 bg-[#00f5a0]/8 p-3"
                  >
                    <img
                      src={
                        c.foto_url ||
                        getFallbackPerkPhoto(
                          invite.estabelecimento.nome,
                          invite.estabelecimento.tipo,
                        )
                      }
                      alt={c.descricao}
                      className="h-14 w-14 shrink-0 rounded-xl border border-white/15 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">{c.descricao}</p>
                      {c.condicao && <p className="mt-0.5 text-xs text-white/65">{c.condicao}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lista de Convidados Confirmados */}
      <div className="glass-card rounded-3xl p-5">
        <h2 className="font-display text-base font-bold text-white">
          Confirmados ({invite.convidados.length})
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {invite.convidados.map((guest) => (
            <div
              key={guest.id}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1.5 pr-3 text-xs text-white/90"
            >
              {guest.foto_url ? (
                <img
                  src={guest.foto_url}
                  alt={guest.nome}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#ff2d95]/30 text-[11px] font-bold text-white">
                  {guest.nome.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span>{guest.nome}</span>
              {guest.is_host && (
                <span className="rounded-full bg-[#ff2d95]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#ff2d95]">
                  Host
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

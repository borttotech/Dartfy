"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { rateEventoAction } from "@/app/actions/eventos";
import { VenueLogo, getFallbackPerkPhoto } from "@/components/ui/VenueLogo";
import { buildInvitationLink, formatEventDate, formatEventTime } from "@/lib/format";
import type { Cortesia, Estabelecimento } from "@/lib/types";

interface ConvidadoItem {
  id: string;
  user_id: string;
  is_host: boolean;
  confirmado_em: string;
  qr_usado: boolean;
  nome: string;
  foto_url: string | null;
}

interface EventoDetailClientProps {
  evento: {
    id: string;
    data: string;
    hora: string;
    invite_code: string;
    pago: boolean;
    feito: boolean;
    nota: number | null;
  };
  estabelecimento: Estabelecimento & { cortesias?: Cortesia[] };
  hostNome: string;
  convidados: ConvidadoItem[];
  isParticipant: boolean;
  myQrUsado: boolean;
  isHost: boolean;
  valorFormatado: string;
}

export function EventoDetailClient({
  evento,
  estabelecimento,
  hostNome,
  convidados,
  isParticipant,
  myQrUsado,
  isHost,
  valorFormatado,
}: EventoDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [copiedInvite, setCopiedInvite] = useState(false);

  const inviteLink = buildInvitationLink(evento.invite_code);
  const shareText = `Bora pro Meet no ${estabelecimento.nome} (${formatEventDate(evento.data)} às ${formatEventTime(evento.hora)})! Confirme sua presença no Dartfy e ganhe cortesia:\n${inviteLink}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const cortesiasAtivas = (estabelecimento.cortesias ?? []).filter((c) => c.ativa);

  async function copyInvite() {
    await navigator.clipboard.writeText(inviteLink);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  }

  function handleRate(stars: number) {
    startTransition(async () => {
      await rateEventoAction(evento.id, stars);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Evento */}
      <section className="glass-card-neon rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              evento.feito
                ? "bg-white/15 text-white/80"
                : evento.pago
                  ? "bg-[#00f5a0]/20 text-[#00f5a0]"
                  : "bg-amber-400/20 text-amber-200"
            }`}
          >
            {evento.feito
              ? "EVENTO ENCERRADO · CONVITE DESABILITADO"
              : evento.pago
                ? "PAGO · LISTA FECHADA"
                : "AGUARDANDO CONFIRMAÇÕES"}
          </span>
          <span className="text-xs font-bold text-[#00e5ff]">
            {formatEventDate(evento.data)} · {formatEventTime(evento.hora)}
          </span>
        </div>

        <div className="mt-3 flex items-start gap-3">
          <VenueLogo
            nome={estabelecimento.nome}
            logoUrl={estabelecimento.logo_url}
            tipo={estabelecimento.tipo}
            size="md"
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-white">
              {estabelecimento.nome}
            </h1>
            <p className="mt-0.5 text-xs text-white/75">
              {estabelecimento.tipo} · {estabelecimento.endereco}, {estabelecimento.bairro} —{" "}
              {estabelecimento.cidade}/{estabelecimento.uf}
            </p>
            <p className="mt-0.5 text-xs text-white/60">Organizado por {hostNome}</p>
          </div>
        </div>

        {/* Aviso de evento encerrado (data atual > data do evento) */}
        {evento.feito && (
          <div className="mt-4 rounded-2xl border border-white/15 bg-black/35 p-3.5 text-xs text-white/75">
            Este evento já passou e foi marcado como concluído. O link de convite foi desabilitado.
          </div>
        )}

        {/* Ações pré-pagamento (Host) — desabilitadas quando evento.feito === true */}
        {!evento.feito && !evento.pago && isHost && (
          <div className="mt-5 space-y-2.5">
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <p className="text-[11px] font-semibold text-[#00e5ff]">LINK DE CONVITE ATIVO</p>
              <p className="mt-0.5 break-all font-mono text-xs text-white/90">{inviteLink}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-neon-cyan flex items-center justify-center rounded-2xl px-3 py-3 text-xs"
              >
                Enviar WhatsApp
              </a>
              <button
                type="button"
                onClick={copyInvite}
                className="rounded-2xl border border-white/15 bg-white/5 px-3 py-3 text-xs font-bold text-white hover:bg-white/10"
              >
                {copiedInvite ? "Copiado!" : "Copiar Link"}
              </button>
            </div>

            <Link
              href={`/eventos/${evento.id}/pagamento`}
              className="btn-neon-pink flex w-full items-center justify-center rounded-2xl px-4 py-3.5 text-sm"
            >
              Fechar Lista e Pagar Pix ({valorFormatado})
            </Link>

            <Link
              href={`/eventos/${evento.id}/editar`}
              className="flex w-full items-center justify-center rounded-2xl border border-white/15 py-2.5 text-xs font-semibold text-white/85 hover:bg-white/5"
            >
              Alterar Local, Data ou Hora (gera novo link)
            </Link>
          </div>
        )}

        {/* Ação pós-pagamento: página dedicada do QR Code de uso único */}
        {evento.pago && isParticipant && (
          <div className="mt-5">
            <Link
              href={`/eventos/${evento.id}/qrcode`}
              className="btn-neon-pink flex w-full items-center justify-center rounded-2xl px-4 py-4 text-sm"
            >
              {myQrUsado ? "Ver Status da Minha Cortesia" : "Abrir Meu QR Code da Cortesia"}
            </Link>
          </div>
        )}
      </section>

      {/* Cortesias do Estabelecimento */}
      <section className="glass-card rounded-3xl p-5">
        <h2 className="font-display text-base font-bold text-white">Cortesias do Local</h2>
        <div className="mt-3 space-y-2.5">
          {cortesiasAtivas.length === 0 ? (
            <p className="text-xs text-white/60">Cortesias sujeitas à disponibilidade do local.</p>
          ) : (
            cortesiasAtivas.map((c) => (
              <div
                key={c.id}
                className="flex items-start gap-3 rounded-2xl border border-[#00f5a0]/20 bg-[#00f5a0]/8 p-3"
              >
                <img
                  src={
                    c.foto_url || getFallbackPerkPhoto(estabelecimento.nome, estabelecimento.tipo)
                  }
                  alt={c.descricao}
                  className="h-14 w-14 shrink-0 rounded-xl border border-white/15 object-cover"
                />
                <div>
                  <p className="text-sm font-semibold text-white">{c.descricao}</p>
                  {c.condicao && <p className="mt-0.5 text-xs text-white/65">{c.condicao}</p>}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Lista de Convidados Confirmados */}
      <section className="glass-card rounded-3xl p-5">
        <h2 className="font-display text-base font-bold text-white">
          Lista de Confirmados ({convidados.length})
        </h2>
        <div className="mt-3 space-y-2">
          {convidados.map((guest) => (
            <div
              key={guest.id}
              className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                {guest.foto_url ? (
                  <img
                    src={guest.foto_url}
                    alt={guest.nome}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ff2d95]/30 text-xs font-bold text-white">
                    {guest.nome.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="text-sm font-semibold text-white">{guest.nome}</p>
                  {guest.is_host && (
                    <span className="text-[10px] font-bold text-[#ff2d95]">Organizador (Host)</span>
                  )}
                </div>
              </div>
              {evento.pago && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    guest.qr_usado
                      ? "bg-[#00f5a0]/20 text-[#00f5a0]"
                      : "bg-white/10 text-white/70"
                  }`}
                >
                  {guest.qr_usado ? "QR Validado" : "QR Ativo"}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Avaliação do Evento (Host após pagamento) */}
      {evento.pago && isHost && (
        <section className="glass-card rounded-3xl p-5 text-center">
          <h2 className="font-display text-base font-bold text-white">Avalie o Meet</h2>
          <p className="mt-1 text-xs text-white/65">
            Como foi a experiência no {estabelecimento.nome}?
          </p>
          <div className="mt-3 flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                disabled={isPending}
                onClick={() => handleRate(star)}
                className={`rounded-xl px-3 py-2 text-lg transition ${
                  (evento.nota ?? 0) >= star
                    ? "bg-[#ffb703]/25 text-[#ffb703]"
                    : "bg-white/5 text-white/35 hover:text-white"
                }`}
              >
                ★
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

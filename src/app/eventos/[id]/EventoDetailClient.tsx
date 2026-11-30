"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  confirmTestPixAction,
  editEventoAction,
  generatePixAction,
  rateEventoAction,
} from "@/app/actions/eventos";
import {
  buildInvitationLink,
  formatBRL,
  formatEventDate,
  formatEventTime,
} from "@/lib/format";
import type { EventPriceBreakdown } from "@/lib/pricing";
import type { Cortesia, Estabelecimento } from "@/lib/types";

interface ConvidadoItem {
  id: string;
  user_id: string;
  is_host: boolean;
  confirmado_em: string;
  qr_token: string;
  qr_usado: boolean;
  qr_usado_em: string | null;
  nome: string;
  foto_url: string | null;
}

interface EventoDetailClientProps {
  evento: {
    id: string;
    host_id: string;
    estabelecimento_id: string;
    data: string;
    hora: string;
    invite_code: string;
    pago: boolean;
    feito: boolean;
    nota: number | null;
    pix_copia_cola: string | null;
    pix_qr_base64: string | null;
  };
  estabelecimento: Estabelecimento & { cortesias?: Cortesia[] };
  hostNome: string;
  convidados: ConvidadoItem[];
  myGuest: ConvidadoItem | null;
  myQrDataUrl: string | null;
  isHost: boolean;
  pricing: EventPriceBreakdown;
  isMpConfigured: boolean;
  estabelecimentosOptions: Array<{
    id: string;
    nome: string;
    tipo: string;
    bairro: string;
    cidade: string;
  }>;
}

export function EventoDetailClient({
  evento,
  estabelecimento,
  hostNome,
  convidados,
  myGuest,
  myQrDataUrl,
  isHost,
  pricing,
  isMpConfigured,
  estabelecimentosOptions,
}: EventoDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [inviteCode, setInviteCode] = useState(evento.invite_code);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedPix, setCopiedPix] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Estado de edição (somente antes do pagamento)
  const [editing, setEditing] = useState(false);
  const [editEstId, setEditEstId] = useState(evento.estabelecimento_id);
  const [editData, setEditData] = useState(evento.data);
  const [editHora, setEditHora] = useState(formatEventTime(evento.hora));

  // Estado Pix Transparente
  const [pixData, setPixData] = useState<{
    copiaCola: string;
    qrDataUrl: string;
    valorCentavos: number;
    mode: "mercado_pago" | "test";
  } | null>(
    evento.pix_copia_cola && evento.pix_qr_base64 && !evento.pago
      ? {
          copiaCola: evento.pix_copia_cola,
          qrDataUrl: evento.pix_qr_base64,
          valorCentavos: pricing.valorCentavos,
          mode: isMpConfigured ? "mercado_pago" : "test",
        }
      : null,
  );

  // Polling automático do status do Pix enquanto o usuário paga
  useEffect(() => {
    if (!pixData || evento.pago) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/eventos/${evento.id}/status`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { pago?: boolean };
        if (json.pago) {
          router.refresh();
        }
      } catch {
        // ignora erro transitório
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [pixData, evento.pago, evento.id, router]);

  const inviteLink = buildInvitationLink(inviteCode);
  const shareText = `Bora pro Meet no ${estabelecimento.nome} (${formatEventDate(evento.data)} às ${formatEventTime(evento.hora)})! Confirme sua presença no Dartfy e ganhe cortesia:\n${inviteLink}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  async function copyText(text: string, which: "invite" | "pix") {
    await navigator.clipboard.writeText(text);
    if (which === "invite") {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } else {
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2000);
    }
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const res = await editEventoAction({
        eventoId: evento.id,
        estabelecimentoId: editEstId,
        data: editData,
        hora: editHora,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInviteCode(res.inviteCode);
      setPixData(null);
      setEditing(false);
      setInfo("Evento atualizado! Um NOVO link de convite foi gerado.");
      router.refresh();
    });
  }

  function handleGeneratePix() {
    setError(null);
    startTransition(async () => {
      const res = await generatePixAction(evento.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPixData({
        copiaCola: res.copiaCola,
        qrDataUrl: res.qrDataUrl,
        valorCentavos: res.valorCentavos,
        mode: res.mode,
      });
    });
  }

  function handleSimulatePaid() {
    setError(null);
    startTransition(async () => {
      const res = await confirmTestPixAction(evento.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleRate(stars: number) {
    startTransition(async () => {
      await rateEventoAction(evento.id, stars);
      router.refresh();
    });
  }

  const cortesiasAtivas = (estabelecimento.cortesias ?? []).filter((c) => c.ativa);

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Evento */}
      <section className="glass-card-neon rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              evento.pago
                ? "bg-[#00f5a0]/20 text-[#00f5a0]"
                : "bg-amber-400/20 text-amber-200"
            }`}
          >
            {evento.pago ? "PAGO · LISTA FECHADA" : "AGUARDANDO CONFIRMAÇÕES"}
          </span>
          <span className="text-xs font-bold text-[#00e5ff]">
            {formatEventDate(evento.data)} · {formatEventTime(evento.hora)}
          </span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold text-white">
          {estabelecimento.nome}
        </h1>
        <p className="mt-1 text-xs text-white/75">
          {estabelecimento.tipo} · {estabelecimento.endereco}, {estabelecimento.bairro} —{" "}
          {estabelecimento.cidade}/{estabelecimento.uf}
        </p>
        <p className="mt-1 text-xs text-white/60">Organizado por {hostNome}</p>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}
        {info && (
          <p className="mt-3 rounded-xl border border-[#00f5a0]/40 bg-[#00f5a0]/15 px-3 py-2 text-xs text-[#00f5a0]">
            {info}
          </p>
        )}

        {/* Ações pré-pagamento (Host) */}
        {!evento.pago && isHost && (
          <div className="mt-4 space-y-2.5">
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
                onClick={() => copyText(inviteLink, "invite")}
                className="rounded-2xl border border-white/15 bg-white/5 px-3 py-3 text-xs font-bold text-white hover:bg-white/10"
              >
                {copiedInvite ? "Copiado!" : "Copiar Link"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="w-full rounded-2xl border border-white/15 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/5"
            >
              {editing ? "Cancelar edição" : "Alterar Local, Data ou Hora (gera novo link)"}
            </button>
          </div>
        )}

        {/* Formulário de edição pré-pagamento */}
        {editing && !evento.pago && isHost && (
          <form onSubmit={handleSaveEdit} className="mt-4 space-y-3 border-t border-white/10 pt-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/80">Estabelecimento</label>
              <select
                value={editEstId}
                onChange={(e) => setEditEstId(e.target.value)}
                className="input-neon"
              >
                {estabelecimentosOptions.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#0d0a1e] text-white">
                    {opt.nome} ({opt.tipo} · {opt.bairro})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/80">Data</label>
                <input
                  type="date"
                  required
                  value={editData}
                  onChange={(e) => setEditData(e.target.value)}
                  className="input-neon"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-white/80">Hora</label>
                <input
                  type="time"
                  required
                  value={editHora}
                  onChange={(e) => setEditHora(e.target.value)}
                  className="input-neon"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="btn-neon-pink w-full rounded-2xl py-3 text-xs disabled:opacity-60"
            >
              {isPending ? "Salvando..." : "Salvar Alterações e Gerar Novo Link"}
            </button>
          </form>
        )}
      </section>

      {/* QR CODE DE USO ÚNICO (somente quando o evento está PAGO) */}
      {evento.pago && myGuest && (
        <section className="glass-card-neon rounded-3xl p-5 text-center">
          <span className="rounded-full bg-[#00f5a0]/20 px-3 py-1 text-xs font-bold text-[#00f5a0]">
            SEU PASSAPORTE DE CORTESIA
          </span>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            QR Code de Uso Único
          </h2>

          {myGuest.qr_usado ? (
            <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-4 text-xs text-amber-100">
              <p className="text-base font-bold">✓ Cortesia já resgatada</p>
              <p className="mt-1 opacity-80">
                Este QR Code foi validado pelo estabelecimento e desabilitado automaticamente.
              </p>
            </div>
          ) : (
            <>
              <p className="mt-1 text-xs text-white/75">
                Apresente este QR Code ao garçom ou caixa de <strong>{estabelecimento.nome}</strong>.
                Ele será desabilitado imediatamente após a leitura.
              </p>
              {myQrDataUrl && (
                <div className="mx-auto mt-4 inline-block rounded-3xl bg-white p-3 shadow-[0_0_30px_rgba(0,229,255,0.3)]">
                  <img
                    src={myQrDataUrl}
                    alt="QR Code da Cortesia Dartfy"
                    className="h-56 w-56 object-contain"
                  />
                </div>
              )}
              <p className="mt-3 font-mono text-xs tracking-widest text-white/60">
                CÓDIGO: {myGuest.qr_token}
              </p>
            </>
          )}
        </section>
      )}

      {/* CHECKOUT PIX TRANSPARENTE (Host, antes do pagamento) */}
      {!evento.pago && isHost && (
        <section className="glass-card rounded-3xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#00e5ff]">PAGAMENTO PIX · MERCADO PAGO</p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                Fechar lista e liberar cortesias
              </h2>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl font-extrabold text-[#00f5a0]">
                {pricing.valorFormatado}
              </p>
              <p className="text-[11px] text-white/60">{pricing.totalPessoas} pessoa(s)</p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl bg-white/5 p-3 text-xs text-white/75">
            <p>
              • Base até 5 pessoas: <strong className="text-white">R$ 4,99</strong>
            </p>
            {pricing.pessoasExtras > 0 && (
              <p className="mt-0.5">
                • {pricing.pessoasExtras} pessoa(s) adicional(is) × R$ 0,99:{" "}
                <strong className="text-white">{formatBRL(pricing.pessoasExtras * 99)}</strong>
              </p>
            )}
            <p className="mt-1 text-[11px] text-amber-200/90">
              Após o pagamento, a lista é travada e os QR Codes de cortesia são liberados
              instantaneamente.
            </p>
          </div>

          {!pixData ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleGeneratePix}
              className="btn-neon-pink mt-4 w-full rounded-2xl px-4 py-4 text-sm disabled:opacity-60"
            >
              {isPending ? "Gerando Pix..." : `Gerar Pix de ${pricing.valorFormatado}`}
            </button>
          ) : (
            <div className="mt-4 space-y-4 text-center">
              <div className="mx-auto inline-block rounded-3xl bg-white p-3">
                <img
                  src={pixData.qrDataUrl}
                  alt="QR Code Pix"
                  className="h-52 w-52 object-contain"
                />
              </div>

              <div className="rounded-2xl border border-white/15 bg-black/40 p-3 text-left">
                <p className="text-[11px] font-semibold text-[#00e5ff]">PIX COPIA E COLA</p>
                <p className="mt-1 break-all font-mono text-[11px] text-white/85">
                  {pixData.copiaCola}
                </p>
              </div>

              <button
                type="button"
                onClick={() => copyText(pixData.copiaCola, "pix")}
                className="btn-neon-cyan w-full rounded-2xl py-3.5 text-sm"
              >
                {copiedPix ? "Código Pix copiado!" : "Copiar Código Pix"}
              </button>

              <p className="text-xs text-white/65">
                Aguardando confirmação instantânea do pagamento...
              </p>

              {pixData.mode === "test" && (
                <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3">
                  <p className="text-xs text-amber-100">
                    Token do Mercado Pago ainda não configurado (Modo Teste MVP).
                  </p>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleSimulatePaid}
                    className="mt-2 w-full rounded-xl bg-amber-400 px-3 py-2.5 text-xs font-bold text-black hover:bg-amber-300"
                  >
                    {isPending ? "Confirmando..." : "Simular Pagamento Pix Confirmado"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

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
                {c.foto_url ? (
                  <img
                    src={c.foto_url}
                    alt={c.descricao}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00f5a0]/20 text-lg">
                    🍸
                  </span>
                )}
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
          <p className="mt-1 text-xs text-white/65">Como foi a experiência no {estabelecimento.nome}?</p>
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

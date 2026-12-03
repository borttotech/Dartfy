"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { createEventoAction } from "@/app/actions/eventos";
import { VenueLogo, getFallbackPerkPhoto } from "@/components/ui/VenueLogo";
import { ESTABELECIMENTO_TIPOS, type Estabelecimento, type EstabelecimentoTipo } from "@/lib/types";
import type { WhatsAppSendResult } from "@/lib/whatsapp";

interface CreateEventoFormProps {
  estabelecimentos: Estabelecimento[];
}

export function CreateEventoForm({ estabelecimentos }: CreateEventoFormProps) {
  const [isPending, startTransition] = useTransition();
  const [tipoFiltro, setTipoFiltro] = useState<EstabelecimentoTipo | "Todos">("Todos");
  const [estabelecimentoId, setEstabelecimentoId] = useState(estabelecimentos[0]?.id ?? "");

  const today = new Date();
  const defaultDate = today.toISOString().slice(0, 10);
  const [data, setData] = useState(defaultDate);
  const [hora, setHora] = useState("20:00");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    eventoId: string;
    inviteCode: string;
    delivery: WhatsAppSendResult;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const filtrados = useMemo(
    () =>
      tipoFiltro === "Todos"
        ? estabelecimentos
        : estabelecimentos.filter((e) => e.tipo === tipoFiltro),
    [estabelecimentos, tipoFiltro],
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createEventoAction({ estabelecimentoId, data, hora });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCreated({
        eventoId: res.eventoId,
        inviteCode: res.inviteCode,
        delivery: res.delivery,
      });
    });
  }

  async function handleCopy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (created) {
    const shareGeneralUrl = `https://wa.me/?text=${encodeURIComponent(created.delivery.message)}`;
    return (
      <div className="space-y-4">
        <div className="glass-card-neon rounded-3xl p-6 text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00f5a0]/20 text-3xl">
            🎉
          </span>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-white">Meet criado!</h1>
          <p className="mt-1 text-xs text-white/75">
            {created.delivery.sent
              ? "Enviamos o link de convite para o seu WhatsApp. Encaminhe para a galera!"
              : "Seu link de convite exclusivo está pronto. Encaminhe agora no WhatsApp da galera!"}
          </p>

          <div className="mt-4 rounded-2xl border border-white/15 bg-black/40 p-3 text-left">
            <p className="text-[11px] font-semibold text-[#00e5ff]">LINK DE CONVITE</p>
            <p className="mt-1 break-all font-mono text-xs text-white">{created.delivery.smartLink}</p>
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            <a
              href={shareGeneralUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-neon-pink flex w-full items-center justify-center rounded-2xl px-4 py-3.5 text-sm"
            >
              Encaminhar Convite no WhatsApp
            </a>
            <button
              type="button"
              onClick={() => handleCopy(created.delivery.smartLink)}
              className="btn-neon-cyan w-full rounded-2xl px-4 py-3 text-sm"
            >
              {copied ? "Link copiado!" : "Copiar Link do Convite"}
            </button>
            <Link
              href={`/eventos/${created.eventoId}`}
              className="rounded-2xl border border-white/15 py-3 text-xs font-bold text-white/85 hover:bg-white/5"
            >
              Abrir Painel do Evento
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">Criar Novo Meet</h1>
        <p className="mt-1 text-xs text-white/70">
          Defina o estabelecimento, data e horário. Enviaremos o link de convite para o seu WhatsApp.
        </p>
      </div>

      {/* Filtro por Tipo */}
      <div className="flex flex-wrap gap-2">
        {(["Todos", ...ESTABELECIMENTO_TIPOS] as const).map((tipo) => (
          <button
            key={tipo}
            type="button"
            onClick={() => setTipoFiltro(tipo)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              tipoFiltro === tipo
                ? "bg-[#ff2d95] text-white shadow-[0_0_16px_rgba(255,45,149,0.45)]"
                : "border border-white/15 bg-white/5 text-white/75 hover:text-white"
            }`}
          >
            {tipo}
          </button>
        ))}
      </div>

      {/* Seleção de Estabelecimento */}
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold text-white/85">
          1. Escolha o Estabelecimento
        </label>
        {filtrados.length === 0 ? (
          <div className="glass-card rounded-2xl p-4 text-xs text-white/65">
            Nenhum estabelecimento encontrado nesta categoria.
          </div>
        ) : (
          <div className="grid gap-3">
            {filtrados.map((est) => {
              const selected = est.id === estabelecimentoId;
              const cortesias = est.cortesias ?? [];
              return (
                <button
                  key={est.id}
                  type="button"
                  onClick={() => setEstabelecimentoId(est.id)}
                  className={`rounded-3xl p-4 text-left transition ${
                    selected
                      ? "glass-card-neon ring-2 ring-[#ff2d95]"
                      : "glass-card hover:border-white/25"
                  }`}
                >
                  {/* Cabeçalho do Estabelecimento com Logo Marca */}
                  <div className="flex items-start gap-3">
                    <VenueLogo nome={est.nome} logoUrl={est.logo_url} tipo={est.tipo} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-base font-bold text-white">
                          {est.nome}
                        </span>
                        <span className="shrink-0 rounded-full bg-[#00e5ff]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#00e5ff]">
                          {est.tipo}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-white/70">
                        {est.endereco} · {est.bairro}, {est.cidade}/{est.uf}
                      </p>
                    </div>
                  </div>

                  {/* Fotos e informações detalhadas das Cortesias */}
                  {cortesias.length > 0 && (
                    <div className="mt-3.5 space-y-2 border-t border-white/10 pt-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#00f5a0]">
                        Cortesia(s) disponível(is)
                      </p>
                      {cortesias.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center gap-3 rounded-2xl border border-[#00f5a0]/20 bg-black/30 p-2.5"
                        >
                          <img
                            src={c.foto_url || getFallbackPerkPhoto(est.nome, est.tipo)}
                            alt={c.descricao}
                            loading="lazy"
                            className="h-16 w-16 shrink-0 rounded-xl border border-white/15 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold leading-snug text-white">
                              {c.descricao}
                            </p>
                            {c.condicao && (
                              <p className="mt-1 text-[11px] leading-snug text-white/65">
                                {c.condicao}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Data e Hora */}
      <div className="glass-card grid grid-cols-1 gap-3 rounded-3xl p-4 min-[360px]:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-white/85">2. Data</label>
          <input
            type="date"
            required
            min={defaultDate}
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="input-neon"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-white/85">3. Horário</label>
          <input
            type="time"
            required
            value={hora}
            onChange={(e) => setHora(e.target.value)}
            className="input-neon"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending || !estabelecimentoId}
        className="btn-neon-pink w-full rounded-2xl px-4 py-4 text-sm disabled:opacity-60"
      >
        {isPending ? "Criando Meet..." : "Criar Meet e Gerar Link de Convite"}
      </button>
    </form>
  );
}

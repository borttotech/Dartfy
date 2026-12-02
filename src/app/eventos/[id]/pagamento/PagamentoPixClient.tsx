"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { confirmTestPixAction, generatePixAction } from "@/app/actions/eventos";
import { formatBRL } from "@/lib/format";
import type { EventPriceBreakdown } from "@/lib/pricing";

interface PagamentoPixClientProps {
  eventoId: string;
  estabelecimentoNome: string;
  pricing: EventPriceBreakdown;
  isMpConfigured: boolean;
  initialPix: {
    copiaCola: string;
    qrDataUrl: string;
    mode: "mercado_pago" | "test";
  } | null;
}

export function PagamentoPixClient({
  eventoId,
  estabelecimentoNome,
  pricing,
  initialPix,
}: PagamentoPixClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pixData, setPixData] = useState(initialPix);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pixData) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/eventos/${eventoId}/status`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { pago?: boolean };
        if (json.pago) {
          router.push(`/eventos/${eventoId}/qrcode`);
          router.refresh();
        }
      } catch {
        // ignora erro transitório
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [pixData, eventoId, router]);

  function handleGeneratePix() {
    setError(null);
    startTransition(async () => {
      const res = await generatePixAction(eventoId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPixData({
        copiaCola: res.copiaCola,
        qrDataUrl: res.qrDataUrl,
        mode: res.mode,
      });
    });
  }

  function handleSimulatePaid() {
    setError(null);
    startTransition(async () => {
      const res = await confirmTestPixAction(eventoId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/eventos/${eventoId}/qrcode`);
      router.refresh();
    });
  }

  async function handleCopy() {
    if (!pixData) return;
    await navigator.clipboard.writeText(pixData.copiaCola);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <Link
        href={`/eventos/${eventoId}`}
        className="inline-block text-xs font-semibold text-[#00e5ff] hover:underline"
      >
        ← Voltar ao Evento
      </Link>

      <section className="glass-card-neon rounded-3xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#00e5ff]">PAGAMENTO PIX · MERCADO PAGO</p>
            <h1 className="mt-1 font-display text-xl font-extrabold text-white">
              {estabelecimentoNome}
            </h1>
          </div>
          <div className="text-right">
            <p className="font-display text-2xl font-extrabold text-[#00f5a0]">
              {pricing.valorFormatado}
            </p>
            <p className="text-[11px] text-white/65">{pricing.totalPessoas} confirmado(s)</p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-white/5 p-3.5 text-xs text-white/80">
          <p>
            • Base até 5 pessoas: <strong className="text-white">R$ 4,99</strong>
          </p>
          {pricing.pessoasExtras > 0 && (
            <p className="mt-0.5">
              • {pricing.pessoasExtras} pessoa(s) adicional(is) × R$ 0,99:{" "}
              <strong className="text-white">{formatBRL(pricing.pessoasExtras * 99)}</strong>
            </p>
          )}
          <p className="mt-1.5 text-[11px] text-amber-200">
            Após o pagamento, a lista é travada e os QR Codes de cortesia são liberados na hora.
          </p>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        {!pixData ? (
          <button
            type="button"
            disabled={isPending}
            onClick={handleGeneratePix}
            className="btn-neon-pink mt-5 w-full rounded-2xl px-4 py-4 text-sm disabled:opacity-60"
          >
            {isPending ? "Gerando Pix..." : `Gerar Pix de ${pricing.valorFormatado}`}
          </button>
        ) : (
          <div className="mt-5 space-y-4 text-center">
            <div className="mx-auto inline-block rounded-3xl bg-white p-3">
              <img
                src={pixData.qrDataUrl}
                alt="QR Code Pix"
                className="h-56 w-56 object-contain"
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
              onClick={handleCopy}
              className="btn-neon-cyan w-full rounded-2xl py-3.5 text-sm"
            >
              {copied ? "Código Pix copiado!" : "Copiar Código Pix"}
            </button>

            <p className="text-xs text-white/70">
              Aguardando confirmação instantânea do pagamento...
            </p>

            {pixData.mode === "test" && (
              <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5">
                <p className="text-xs text-amber-100">
                  Modo de teste MVP ativo (Mercado Pago ainda sem token de produção).
                </p>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSimulatePaid}
                  className="mt-2.5 w-full rounded-xl bg-amber-400 px-3 py-2.5 text-xs font-bold text-black hover:bg-amber-300"
                >
                  {isPending ? "Confirmando..." : "Simular Pagamento Pix Confirmado"}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

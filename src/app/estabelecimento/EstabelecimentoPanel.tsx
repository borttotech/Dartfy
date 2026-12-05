"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { validateQrCodeAction, type QrValidationResult } from "@/app/actions/estabelecimento";
import { formatEventDate, formatEventTime } from "@/lib/format";

interface EventoRow {
  id: string;
  data: string;
  hora: string;
  pago: boolean;
  feito: boolean;
  hostNome: string;
  totalConvidados: number;
  totalResgatados: number;
}

interface EstabelecimentoPanelProps {
  estabelecimentoNome: string;
  estabelecimentoLocal: string;
  eventos: EventoRow[];
}

export function EstabelecimentoPanel({
  estabelecimentoNome,
  estabelecimentoLocal,
  eventos,
}: EstabelecimentoPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [manualCode, setManualCode] = useState("");
  const [result, setResult] = useState<QrValidationResult | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanningRef = useRef(false);

  const totalPagos = eventos.filter((e) => e.pago).length;
  const totalConvidados = eventos.reduce((acc, e) => acc + e.totalConvidados, 0);
  const totalResgatados = eventos.reduce((acc, e) => acc + e.totalResgatados, 0);

  function stopCamera() {
    scanningRef.current = false;
    setCameraActive(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  useEffect(() => {
    return () => stopCamera();
  }, []);

  function runValidation(token: string) {
    setResult(null);
    startTransition(async () => {
      const res = await validateQrCodeAction(token);
      setResult(res);
      if (res.ok) {
        setManualCode("");
        router.refresh();
      }
    });
  }

  async function startCameraScanner() {
    setCameraError(null);
    setResult(null);

    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Câmera indisponível neste navegador. Digite o código manualmente abaixo.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Aguarda elemento <video> montar
      setTimeout(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        // Usa BarcodeDetector nativo (Chrome/Edge/Android) quando disponível
        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setCameraError(
            "Leitura automática não suportada neste navegador (ex: iOS Safari). Digite o código exibido abaixo do QR do cliente.",
          );
          return;
        }

        const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
        scanningRef.current = true;

        const tick = async () => {
          if (!scanningRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              stopCamera();
              runValidation(codes[0].rawValue);
              return;
            }
          } catch {
            // continua escaneando
          }
          if (scanningRef.current) {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      }, 150);
    } catch {
      setCameraError("Permissão de câmera negada. Use a validação manual abaixo.");
    }
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <section className="glass-card-neon rounded-3xl p-5">
        <p className="text-xs font-bold text-[#00e5ff]">PAINEL DO ESTABELECIMENTO</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
          {estabelecimentoNome}
        </h1>
        <p className="text-xs text-white/70">{estabelecimentoLocal}</p>

        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl bg-white/5 p-3">
            <p className="font-display text-xl font-extrabold text-white">{totalPagos}</p>
            <p className="text-[11px] text-white/60">Meets Pagos</p>
          </div>
          <div className="rounded-2xl bg-white/5 p-3">
            <p className="font-display text-xl font-extrabold text-[#00e5ff]">{totalConvidados}</p>
            <p className="text-[11px] text-white/60">Convidados</p>
          </div>
          <div className="rounded-2xl bg-white/5 p-3">
            <p className="font-display text-xl font-extrabold text-[#00f5a0]">{totalResgatados}</p>
            <p className="text-[11px] text-white/60">Cortesias</p>
          </div>
        </div>
      </section>

      {/* Leitor de QR Code */}
      <section className="glass-card space-y-4 rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Validar QR Code</h2>
            <p className="text-xs text-white/65">
              Leia o QR do cliente para entregar a cortesia e desabilitar o código.
            </p>
          </div>
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCameraScanner}
              className="btn-neon-cyan shrink-0 rounded-2xl px-4 py-2.5 text-xs"
            >
              📷 Abrir Câmera
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="shrink-0 rounded-2xl border border-white/20 px-4 py-2.5 text-xs font-bold text-white"
            >
              Fechar
            </button>
          )}
        </div>

        {cameraActive && (
          <div className="overflow-hidden rounded-2xl border border-[#00e5ff]/40 bg-black">
            <video ref={videoRef} playsInline muted className="aspect-square w-full object-cover" />
          </div>
        )}

        {cameraError && (
          <p className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
            {cameraError}
          </p>
        )}

        {/* Entrada manual de contingência */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runValidation(manualCode);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            maxLength={40}
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value.toUpperCase())}
            placeholder="Ou digite o código do QR..."
            className="input-neon flex-1 font-mono uppercase"
          />
          <button
            type="submit"
            disabled={isPending || !manualCode.trim()}
            className="btn-neon-pink shrink-0 rounded-2xl px-4 text-xs disabled:opacity-50"
          >
            {isPending ? "..." : "Validar"}
          </button>
        </form>

        {/* Resultado da validação */}
        {result && (
          <div
            className={`rounded-2xl border p-4 ${
              result.ok
                ? "border-[#00f5a0]/50 bg-[#00f5a0]/15 text-white"
                : "border-rose-500/50 bg-rose-500/15 text-rose-100"
            }`}
          >
            {result.ok ? (
              <div className="space-y-2">
                <p className="font-display text-base font-extrabold text-[#00f5a0]">
                  ✓ CORTESIA LIBERADA!
                </p>
                <p className="text-sm font-bold text-white">
                  Cliente: {result.convidado?.nome}
                </p>
                <p className="text-xs text-white/80">
                  QR Code desabilitado com sucesso. Entregue uma das cortesias disponíveis:
                </p>
                <ul className="list-disc pl-4 text-xs text-white/90">
                  {(result.cortesias ?? []).map((c) => (
                    <li key={c.id}>{c.descricao}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div>
                <p className="font-display text-base font-extrabold text-rose-300">
                  ✕ VALIDAÇÃO RECUSADA
                </p>
                <p className="mt-1 text-xs">{result.error}</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Dashboard de Eventos Marcados */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-white">Eventos Agendados</h2>
        {eventos.length === 0 ? (
          <div className="glass-card rounded-3xl p-5 text-center text-xs text-white/65">
            Nenhum evento agendado para este estabelecimento ainda.
          </div>
        ) : (
          <div className="space-y-2.5">
            {eventos.map((ev) => (
              <div key={ev.id} className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      ev.pago
                        ? "bg-[#00f5a0]/20 text-[#00f5a0]"
                        : "bg-amber-400/20 text-amber-200"
                    }`}
                  >
                    {ev.pago ? "PAGO" : "PENDENTE"}
                  </span>
                  <span className="text-xs font-bold text-[#00e5ff]">
                    {formatEventDate(ev.data)} · {formatEventTime(ev.hora)}
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-white">Host: {ev.hostNome}</p>
                <p className="mt-0.5 text-xs text-white/70">
                  {ev.totalConvidados} confirmado(s) ·{" "}
                  <strong className="text-[#00f5a0]">{ev.totalResgatados} cortesia(s)</strong>{" "}
                  resgatada(s)
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

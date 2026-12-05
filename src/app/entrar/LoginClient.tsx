"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  checkWhatsAppAction,
  loginWithPasswordAction,
  sendReloginSmartLinkAction,
} from "@/app/actions/auth";
import { formatEventDate, formatEventTime, formatWhatsApp, normalizeWhatsApp } from "@/lib/format";
import type { PublicInviteData } from "@/lib/types";
import type { WhatsAppSendResult } from "@/lib/whatsapp";

export function LoginClient({
  inviteCode,
  invitePreview,
}: {
  inviteCode?: string;
  invitePreview?: PublicInviteData | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [step, setStep] = useState<"whatsapp" | "password" | "link_sent">("whatsapp");
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<WhatsAppSendResult | null>(null);

  function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const digits = normalizeWhatsApp(whatsapp);
    startTransition(async () => {
      const res = await checkWhatsAppAction(digits, inviteCode);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.exists) {
        setStep("password");
      } else {
        setDelivery(res.delivery);
        setStep("link_sent");
      }
    });
  }

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const digits = normalizeWhatsApp(whatsapp);
    startTransition(async () => {
      const res = await loginWithPasswordAction({
        whatsapp: digits,
        password,
        inviteCode,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(res.redirectTo);
      router.refresh();
    });
  }

  function handleReloginLink() {
    setError(null);
    const digits = normalizeWhatsApp(whatsapp);
    startTransition(async () => {
      const res = await sendReloginSmartLinkAction(digits, inviteCode);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDelivery(res.delivery);
      setInfo("SmartLink de acesso enviado para o seu WhatsApp!");
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <div className="space-y-5">
        <div className="flex flex-col items-center text-center">
          <Link href="/">
            <img
              src="/brand/app-type.png"
              alt="Dartfy"
              className="h-11 w-auto object-contain drop-shadow-[0_0_20px_rgba(255,45,149,0.5)]"
            />
          </Link>
        </div>

        {invitePreview && (
          <div className="glass-card-neon rounded-3xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#ff2d95]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#ff2d95]">
                CONVITE DARTFY
              </span>
              <span className="text-xs font-semibold text-[#00e5ff]">
                {formatEventDate(invitePreview.data)} · {formatEventTime(invitePreview.hora)}
              </span>
            </div>
            <h2 className="mt-2 font-display text-lg font-bold text-white">
              {invitePreview.estabelecimento.nome}
            </h2>
            <p className="text-xs text-white/75">
              Host: <strong className="text-white">{invitePreview.host.nome}</strong>
            </p>
          </div>
        )}

        <div className="glass-card rounded-3xl p-6">
          {step === "whatsapp" && (
            <form onSubmit={handleCheck} className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-white">Entrar no Dartfy</h1>
                <p className="mt-1 text-xs text-white/75">
                  Informe seu WhatsApp com DDD (11 dígitos). Se ainda não tiver conta, enviaremos seu
                  SmartLink de cadastro.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/85">
                  WhatsApp (com DDD)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  autoFocus
                  maxLength={15}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(formatWhatsApp(e.target.value))}
                  placeholder="(41) 99999-9999"
                  className="input-neon"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="btn-neon-pink w-full rounded-2xl px-4 py-3.5 text-sm disabled:opacity-60"
              >
                {isPending ? "Verificando..." : "Continuar"}
              </button>
            </form>
          )}

          {step === "password" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setStep("whatsapp");
                    setError(null);
                  }}
                  className="mb-2 text-xs font-semibold text-[#00e5ff] hover:underline"
                >
                  ← Trocar número
                </button>
                <h1 className="font-display text-xl font-bold text-white">Digite sua senha</h1>
                <p className="mt-1 text-xs text-white/75">
                  WhatsApp <strong className="text-white">{whatsapp}</strong> encontrado.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/85">Senha</label>
                <input
                  type="password"
                  required
                  autoFocus
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="input-neon"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {error}
                </p>
              )}
              {info && (
                <p className="rounded-xl border border-[#00f5a0]/40 bg-[#00f5a0]/15 px-3 py-2 text-xs text-[#00f5a0]">
                  {info}
                </p>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="btn-neon-pink w-full rounded-2xl px-4 py-3.5 text-sm disabled:opacity-60"
              >
                {isPending ? "Entrando..." : "Entrar"}
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={handleReloginLink}
                className="w-full rounded-xl border border-white/15 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/5"
              >
                Enviar SmartLink para meu WhatsApp
              </button>
            </form>
          )}

          {step === "link_sent" && delivery && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#00f5a0]/20 text-xl">
                  💬
                </span>
                <div>
                  <h1 className="font-display text-lg font-bold text-white">
                    {delivery.sent ? "SmartLink enviado!" : "SmartLink gerado!"}
                  </h1>
                  <p className="text-xs text-white/70">Para {whatsapp}</p>
                </div>
              </div>

              {delivery.sent ? (
                <p className="text-xs leading-relaxed text-white/85">
                  Enviamos seu link de cadastro no WhatsApp. Toque no link recebido para criar sua
                  conta e entrar no Dartfy.
                </p>
              ) : (
                <div className="rounded-2xl border border-[#00e5ff]/30 bg-[#00e5ff]/10 p-3 text-xs text-white/85">
                  <p className="font-semibold text-[#00e5ff]">Modo MVP</p>
                  <p className="mt-0.5">
                    Clique abaixo para ir direto à página de cadastro ou enviar no WhatsApp:
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <a
                  href={delivery.smartLink}
                  className="btn-neon-pink flex w-full items-center justify-center rounded-2xl px-4 py-3.5 text-sm"
                >
                  Abrir Página de Cadastro
                </a>
                <a
                  href={delivery.waMeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-neon-cyan flex w-full items-center justify-center rounded-2xl px-4 py-3 text-sm"
                >
                  Enviar no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setStep("whatsapp")}
                  className="mt-1 text-xs text-white/60 hover:text-white"
                >
                  Voltar e corrigir número
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

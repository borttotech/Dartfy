"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  checkWhatsAppAction,
  completeSignUpAction,
  loginWithPasswordAction,
  sendReloginSmartLinkAction,
} from "@/app/actions/auth";
import { formatEventDate, formatEventTime, formatWhatsApp, normalizeWhatsApp } from "@/lib/format";
import type { PublicInviteData } from "@/lib/types";
import type { WhatsAppSendResult } from "@/lib/whatsapp";

interface SmartLinkGateProps {
  mode: "home" | "signup" | "invitation" | "signup_invitation";
  prefilledWhatsApp?: string;
  inviteCode?: string;
  invitePreview?: PublicInviteData | null;
}

export function SmartLinkGate({
  mode,
  prefilledWhatsApp = "",
  inviteCode,
  invitePreview,
}: SmartLinkGateProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isSignUpMode = mode === "signup" || mode === "signup_invitation";

  const [step, setStep] = useState<"whatsapp" | "password" | "link_sent" | "signup">(
    isSignUpMode ? "signup" : "whatsapp",
  );
  const [whatsapp, setWhatsapp] = useState(
    prefilledWhatsApp ? formatWhatsApp(prefilledWhatsApp) : "",
  );
  const [nome, setNome] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<WhatsAppSendResult | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  function handleCheckWhatsApp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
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

  function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const digits = normalizeWhatsApp(whatsapp);
    startTransition(async () => {
      const res = await completeSignUpAction({
        whatsapp: digits,
        nome,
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
      setInfoMsg("SmartLink de acesso enviado para o seu WhatsApp!");
    });
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between px-4 py-6">
      <div className="space-y-5">
        {/* Topo com logo neon */}
        <div className="flex flex-col items-center text-center">
          <img
            src="/brand/app-type.png"
            alt="Dartfy"
            className="h-12 w-auto object-contain drop-shadow-[0_0_20px_rgba(255,45,149,0.5)]"
          />
          <p className="mt-2 max-w-xs text-xs text-white/75">
            Organize o Meet, chame a galera pelo WhatsApp, feche a lista, pague no Pix e todo mundo
            ganha cortesia no bar!
          </p>
        </div>

        {/* Preview do convite quando vier de ?Invitation= ou ?SignUpInvitation= */}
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
            <p className="text-xs text-white/70">
              Host: <strong className="text-white">{invitePreview.host.nome}</strong> ·{" "}
              {invitePreview.estabelecimento.bairro}, {invitePreview.estabelecimento.cidade}
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs text-white/80">
              <span>{invitePreview.convidados.length} confirmado(s)</span>
              <span>{invitePreview.cortesias.length} cortesia(s) no local</span>
            </div>
          </div>
        )}

        {/* Card Principal de Acesso / Cadastro */}
        <div className="glass-card rounded-3xl p-5">
          {step === "whatsapp" && (
            <form onSubmit={handleCheckWhatsApp} className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  {invitePreview ? "Entre para confirmar presença" : "Entrar no Dartfy"}
                </h1>
                <p className="mt-1 text-xs text-white/70">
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
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(formatWhatsApp(e.target.value))}
                  placeholder="(11) 99999-9999"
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
                {isPending ? "Verificando..." : "Continuar com WhatsApp"}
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
                <h1 className="font-display text-xl font-bold text-white">Bem-vindo de volta!</h1>
                <p className="mt-1 text-xs text-white/70">
                  WhatsApp <strong className="text-white">{whatsapp}</strong> encontrado. Digite sua
                  senha para entrar.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/85">Senha</label>
                <input
                  type="password"
                  required
                  autoFocus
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

              {infoMsg && (
                <p className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                  {infoMsg}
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
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#00f5a0]/20 text-lg">
                  💬
                </span>
                <div>
                  <h1 className="font-display text-lg font-bold text-white">
                    {delivery.sent ? "SmartLink enviado no WhatsApp!" : "Seu SmartLink está pronto!"}
                  </h1>
                  <p className="text-xs text-white/70">Para {whatsapp}</p>
                </div>
              </div>

              {delivery.sent ? (
                <p className="text-xs leading-relaxed text-white/80">
                  Enviamos uma mensagem no seu WhatsApp com o link exclusivo para concluir seu
                  cadastro. Abra o link por lá para continuar!
                </p>
              ) : (
                <div className="space-y-2 rounded-2xl border border-[#00e5ff]/30 bg-[#00e5ff]/10 p-3 text-xs text-white/85">
                  <p className="font-semibold text-[#00e5ff]">Modo MVP (WhatsApp API em configuração)</p>
                  <p>
                    Enquanto a WhatsApp Cloud API não está ativa, você pode abrir seu SmartLink
                    diretamente abaixo ou enviá-lo pelo WhatsApp:
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <a
                  href={delivery.smartLink}
                  className="btn-neon-pink flex w-full items-center justify-center rounded-2xl px-4 py-3 text-sm"
                >
                  Abrir SmartLink de Cadastro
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

          {step === "signup" && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <span className="rounded-full bg-[#00e5ff]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#00e5ff]">
                  CADASTRO RÁPIDO
                </span>
                <h1 className="mt-2 font-display text-xl font-bold text-white">
                  Conclua seu cadastro
                </h1>
                <p className="mt-1 text-xs text-white/70">
                  Seu WhatsApp já foi validado pelo SmartLink. Só falta seu nome e uma senha.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/85">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  value={whatsapp}
                  readOnly
                  className="input-neon cursor-not-allowed opacity-75"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/85">
                  Como quer ser chamado?
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Victor, Ana Paula..."
                  className="input-neon"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-white/85">
                  Crie uma senha (mínimo 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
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
                {isPending
                  ? "Criando conta..."
                  : inviteCode
                    ? "Cadastrar e Confirmar Convite"
                    : "Finalizar Cadastro e Entrar"}
              </button>
            </form>
          )}
        </div>

        {/* Visual Splash + Como Funciona (AppWorkflow) na tela inicial */}
        {mode === "home" && step === "whatsapp" && (
          <div className="space-y-4">
            <div className="glass-card overflow-hidden rounded-3xl">
              <img
                src="/brand/app-workflow.jpg"
                alt="Como funciona o Dartfy: 1. Crie o Meet, 2. Convide pelo WhatsApp, 3. Feche e pague no Pix, 4. Resgate sua cortesia"
                className="h-auto w-full object-cover"
              />
            </div>

            <div className="glass-card overflow-hidden rounded-3xl">
              <img
                src="/brand/app-splash.jpg"
                alt="Dartfy Nightlife"
                className="max-h-72 w-full object-cover object-center"
              />
            </div>
          </div>
        )}
      </div>

      <footer className="mt-8 text-center text-[11px] text-white/45">
        Dartfy · Meet, Pix &amp; Cortesia no Bar
      </footer>
    </div>
  );
}

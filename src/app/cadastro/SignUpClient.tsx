"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { completeSignUpAction } from "@/app/actions/auth";
import { formatEventDate, formatEventTime, formatWhatsApp, normalizeWhatsApp } from "@/lib/format";
import type { PublicInviteData } from "@/lib/types";

export function SignUpClient({
  prefilledWhatsApp,
  inviteCode,
  invitePreview,
}: {
  prefilledWhatsApp: string;
  inviteCode?: string;
  invitePreview?: PublicInviteData | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [nome, setNome] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const formattedWhatsApp = formatWhatsApp(prefilledWhatsApp);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await completeSignUpAction({
        whatsapp: normalizeWhatsApp(prefilledWhatsApp),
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

        <form onSubmit={handleSubmit} className="glass-card space-y-4 rounded-3xl p-6">
          <div>
            <span className="rounded-full bg-[#00e5ff]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#00e5ff]">
              CADASTRO RÁPIDO
            </span>
            <h1 className="mt-2 font-display text-xl font-bold text-white">Conclua seu cadastro</h1>
            <p className="mt-1 text-xs text-white/75">
              Seu WhatsApp já foi preenchido pelo SmartLink. Informe como quer ser chamado e crie
              sua senha.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/85">WhatsApp</label>
            <input
              type="tel"
              value={formattedWhatsApp}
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
              maxLength={60}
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
              maxLength={72}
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
                ? "Cadastrar e Continuar para o Convite"
                : "Finalizar Cadastro e Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}

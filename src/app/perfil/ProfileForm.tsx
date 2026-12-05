"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { updateProfileAction } from "@/app/actions/perfil";
import { signOutAction } from "@/app/actions/auth";
import { formatCPF, formatWhatsApp } from "@/lib/format";
import { SEXO_OPCOES, type UserProfile } from "@/lib/types";

const PREFERENCIAS_OPCOES = [
  "Bar",
  "Restaurante",
  "Balada",
  "Cafeteria",
  "Drinks Autorais",
  "Chopp Artesanal",
  "Música ao Vivo",
  "Rooftop",
];

export function ProfileForm({ profile }: { profile: UserProfile }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [cpf, setCpf] = useState(profile.cpf ? formatCPF(profile.cpf) : "");
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>(profile.preferencias ?? []);

  function togglePref(pref: string) {
    setSelectedPrefs((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref],
    );
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const formData = new FormData(e.currentTarget);
    formData.delete("preferencias");
    selectedPrefs.forEach((p) => formData.append("preferencias", p));

    startTransition(async () => {
      const res = await updateProfileAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="glass-card-neon flex items-center justify-between gap-2.5 rounded-3xl p-4 min-[360px]:p-5">
        <div className="flex min-w-0 items-center gap-3">
          {profile.foto_url ? (
            <img
              src={profile.foto_url}
              alt={profile.nome}
              className="h-14 w-14 shrink-0 rounded-2xl border border-white/20 object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff2d95] to-[#9d4edd] font-display text-xl font-extrabold text-white">
              {profile.nome.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold text-white min-[360px]:text-xl">
              {profile.nome}
            </h1>
            <p className="whitespace-nowrap text-xs font-medium text-white/80">
              {formatWhatsApp(profile.whatsapp)}
            </p>
          </div>
        </div>
        <span
          className={`flex shrink-0 flex-col items-center justify-center rounded-2xl px-2.5 py-1.5 text-center text-[10px] font-extrabold leading-tight tracking-wide ${
            profile.onboarded
              ? "bg-[#00f5a0]/20 text-[#00f5a0]"
              : "bg-amber-400/20 text-amber-200"
          }`}
        >
          {profile.onboarded ? (
            <>
              <span>ON</span>
              <span>BOARD ✓</span>
            </>
          ) : (
            <>
              <span>COMPLETAR</span>
              <span>PERFIL</span>
            </>
          )}
        </span>
      </div>

      {/* Botão exclusivo para Embaixador (Ambassador): Cadastro de Novos Parceiros + Cortesia */}
      {profile.status === "Embaixador" && (
        <div className="glass-card-neon rounded-3xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#00e5ff]">
                Área do Embaixador
              </p>
              <p className="mt-0.5 font-display text-base font-bold text-white">
                Cadastrar Novos Parceiros
              </p>
              <p className="mt-0.5 text-xs text-white/75">
                Adicione novos estabelecimentos parceiros e suas cortesias no Dartfy.
              </p>
            </div>
            <span className="text-2xl">🌟</span>
          </div>
          <Link
            href="/embaixador"
            className="btn-neon-cyan mt-4 flex w-full items-center justify-center rounded-2xl px-4 py-3 text-sm"
          >
            Cadastrar Novo Parceiro + Cortesia
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-card space-y-4 rounded-3xl p-5">
        <div>
          <h2 className="font-display text-base font-bold text-white">Seus Dados (Onboarding)</h2>
          <p className="mt-0.5 text-xs text-white/65">
            Complete seus dados para ficar ON BOARD no Dartfy.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-white/85">
            Como quer ser chamado?
          </label>
          <input
            name="nome"
            type="text"
            required
            maxLength={60}
            defaultValue={profile.nome}
            className="input-neon"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-white/85">Foto de Perfil</label>
          <input
            name="foto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="input-neon text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#ff2d95]/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#ff2d95]"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">Sexo</label>
            <select name="sexo" defaultValue={profile.sexo ?? ""} className="input-neon">
              <option value="" className="bg-[#0d0a1e]">
                Selecionar...
              </option>
              {SEXO_OPCOES.map((s) => (
                <option key={s} value={s} className="bg-[#0d0a1e]">
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">
              Data de Nascimento
            </label>
            <input
              name="data_nascimento"
              type="date"
              defaultValue={profile.data_nascimento ?? ""}
              className="input-neon"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">E-mail</label>
            <input
              name="email"
              type="email"
              maxLength={120}
              defaultValue={profile.email ?? ""}
              placeholder="voce@email.com"
              className="input-neon"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">CPF</label>
            <input
              name="cpf"
              type="text"
              inputMode="numeric"
              maxLength={14}
              value={cpf}
              onChange={(e) => setCpf(formatCPF(e.target.value))}
              placeholder="000.000.000-00"
              className="input-neon"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="mb-1 block text-xs font-semibold text-white/85">Cidade</label>
            <input
              name="cidade"
              type="text"
              maxLength={80}
              defaultValue={profile.cidade ?? ""}
              placeholder="São Paulo"
              className="input-neon"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">UF</label>
            <input
              name="uf"
              type="text"
              maxLength={2}
              defaultValue={profile.uf ?? ""}
              placeholder="SP"
              className="input-neon uppercase"
            />
          </div>
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold text-white/85">Preferências</label>
          <div className="flex flex-wrap gap-2">
            {PREFERENCIAS_OPCOES.map((pref) => {
              const active = selectedPrefs.includes(pref);
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => togglePref(pref)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#00e5ff] text-[#050814]"
                      : "border border-white/15 bg-white/5 text-white/75 hover:text-white"
                  }`}
                >
                  {pref}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}
        {saved && (
          <p className="rounded-xl border border-[#00f5a0]/40 bg-[#00f5a0]/15 px-3 py-2 text-xs text-[#00f5a0]">
            Perfil atualizado com sucesso!
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="btn-neon-pink w-full rounded-2xl py-3.5 text-sm disabled:opacity-60"
        >
          {isPending ? "Salvando..." : "Salvar Perfil"}
        </button>
      </form>

      <form action={signOutAction}>
        <button
          type="submit"
          className="w-full rounded-2xl border border-rose-500/35 bg-rose-500/10 py-3 text-xs font-bold text-rose-200 hover:bg-rose-500/20"
        >
          Sair da Conta
        </button>
      </form>
    </div>
  );
}

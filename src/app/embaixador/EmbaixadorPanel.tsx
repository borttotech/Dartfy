"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createCortesiaAction, createEstabelecimentoAction } from "@/app/actions/embaixador";
import { VenueLogo } from "@/components/ui/VenueLogo";
import { formatCNPJ, formatWhatsApp } from "@/lib/format";
import { ESTABELECIMENTO_TIPOS, type Estabelecimento } from "@/lib/types";

export function EmbaixadorPanel({ estabelecimentos }: { estabelecimentos: Estabelecimento[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"estabelecimento" | "cortesia">("estabelecimento");
  const [cnpj, setCnpj] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleCreateEst(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const res = await createEstabelecimentoAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      form.reset();
      setCnpj("");
      setWhatsapp("");
      setSuccess("Estabelecimento cadastrado com sucesso!");
      router.refresh();
    });
  }

  function handleCreateCortesia(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const form = e.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const res = await createCortesiaAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      form.reset();
      setSuccess("Cortesia cadastrada com sucesso!");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="glass-card-neon rounded-3xl p-5">
        <p className="text-xs font-bold text-[#ff2d95]">ÁREA DO EMBAIXADOR</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-white">
          Expansão de Estabelecimentos
        </h1>
        <p className="mt-1 text-xs text-white/75">
          Cadastre novos bares, restaurantes, baladas e cafeterias parceiras e suas cortesias.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("estabelecimento");
              setError(null);
              setSuccess(null);
            }}
            className={`rounded-2xl py-2.5 text-xs font-bold transition ${
              tab === "estabelecimento"
                ? "bg-[#ff2d95] text-white"
                : "border border-white/15 bg-white/5 text-white/75"
            }`}
          >
            + Novo Estabelecimento
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("cortesia");
              setError(null);
              setSuccess(null);
            }}
            className={`rounded-2xl py-2.5 text-xs font-bold transition ${
              tab === "cortesia"
                ? "bg-[#00e5ff] text-[#050814]"
                : "border border-white/15 bg-white/5 text-white/75"
            }`}
          >
            + Nova Cortesia
          </button>
        </div>
      </section>

      {error && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-xl border border-[#00f5a0]/40 bg-[#00f5a0]/15 px-3 py-2 text-xs text-[#00f5a0]">
          {success}
        </p>
      )}

      {tab === "estabelecimento" ? (
        <form onSubmit={handleCreateEst} className="glass-card space-y-3.5 rounded-3xl p-5">
          <h2 className="font-display text-base font-bold text-white">
            Cadastrar Estabelecimento
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">Nome *</label>
              <input
                name="nome"
                required
                maxLength={80}
                placeholder="Ex: Bar do Neon"
                className="input-neon"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">Tipo *</label>
              <select name="tipo" required className="input-neon">
                {ESTABELECIMENTO_TIPOS.map((t) => (
                  <option key={t} value={t} className="bg-[#0d0a1e]">
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">CNPJ *</label>
              <input
                name="cnpj"
                required
                inputMode="numeric"
                maxLength={18}
                value={cnpj}
                onChange={(e) => setCnpj(formatCNPJ(e.target.value))}
                placeholder="00.000.000/0001-00"
                className="input-neon"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">
                Nome do Contato *
              </label>
              <input
                name="nome_contato"
                required
                maxLength={60}
                placeholder="Responsável"
                className="input-neon"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">
              WhatsApp do Estabelecimento *
            </label>
            <input
              name="whatsapp"
              type="tel"
              inputMode="numeric"
              required
              maxLength={15}
              value={whatsapp}
              onChange={(e) => setWhatsapp(formatWhatsApp(e.target.value))}
              placeholder="(41) 99999-9999"
              className="input-neon"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">Endereço *</label>
            <input
              name="endereco"
              required
              maxLength={120}
              placeholder="Rua, número"
              className="input-neon"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">Bairro *</label>
              <input
                name="bairro"
                required
                maxLength={60}
                placeholder="Pinheiros"
                className="input-neon"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">Cidade *</label>
              <input
                name="cidade"
                required
                maxLength={80}
                placeholder="São Paulo"
                className="input-neon"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">UF *</label>
              <input name="uf" required defaultValue="SP" maxLength={2} className="input-neon uppercase" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">
              Redes Sociais (separadas por vírgula)
            </label>
            <input
              name="redes_sociais"
              maxLength={240}
              placeholder="@bardoneon, https://instagram.com/bardoneon"
              className="input-neon"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">
              Logo Marca do Estabelecimento (opcional)
            </label>
            <input
              name="logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="input-neon text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#ff2d95]/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#ff2d95]"
            />
          </div>

          {/* Cortesia inicial já integrada ao cadastro do Parceiro */}
          <div className="space-y-3 border-t border-white/10 pt-3.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#00f5a0]">
              Cortesia Inicial do Parceiro (opcional)
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">
                Descrição da Cortesia
              </label>
              <input
                name="cortesia_descricao"
                maxLength={200}
                placeholder="Ex: 1 Chopp 400ml ou 1 Caipirinha da casa"
                className="input-neon"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">Condição</label>
              <input
                name="cortesia_condicao"
                maxLength={200}
                placeholder="Ex: Válido mediante QR Code Dartfy no evento pago"
                className="input-neon"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-white/85">
                Foto da Cortesia
              </label>
              <input
                name="cortesia_foto"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="input-neon text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#00f5a0]/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#00f5a0]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="btn-neon-pink w-full rounded-2xl py-3.5 text-sm disabled:opacity-60"
          >
            {isPending ? "Cadastrando..." : "Salvar Parceiro e Cortesia"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleCreateCortesia} className="glass-card space-y-3.5 rounded-3xl p-5">
          <h2 className="font-display text-base font-bold text-white">Cadastrar Cortesia</h2>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">
              Estabelecimento *
            </label>
            <select name="estabelecimento_id" required className="input-neon">
              {estabelecimentos.map((e) => (
                <option key={e.id} value={e.id} className="bg-[#0d0a1e]">
                  {e.nome} ({e.tipo})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">
              Descrição da Cortesia *
            </label>
            <textarea
              name="descricao"
              required
              rows={3}
              maxLength={200}
              placeholder="Ex: 1 Gin Tônica da casa ou 1 Chopp 400ml"
              className="input-neon"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">Condição</label>
            <input
              name="condicao"
              maxLength={200}
              placeholder="Ex: Válido mediante QR Code Dartfy no evento pago"
              className="input-neon"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-white/85">
              Foto da Cortesia (opcional)
            </label>
            <input
              name="foto"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="input-neon text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#00e5ff]/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#00e5ff]"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="btn-neon-cyan w-full rounded-2xl py-3.5 text-sm disabled:opacity-60"
          >
            {isPending ? "Salvando..." : "Salvar Cortesia"}
          </button>
        </form>
      )}

      {/* Lista de Estabelecimentos */}
      <section className="space-y-2.5">
        <h2 className="font-display text-lg font-bold text-white">
          Estabelecimentos Parceiros ({estabelecimentos.length})
        </h2>
        {estabelecimentos.map((e) => (
          <div key={e.id} className="glass-card flex items-start gap-3 rounded-2xl p-4">
            <VenueLogo nome={e.nome} logoUrl={e.logo_url} tipo={e.tipo} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-display text-base font-bold text-white">{e.nome}</p>
                <span className="shrink-0 rounded-full bg-[#00e5ff]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#00e5ff]">
                  {e.tipo}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-white/65">
                {e.endereco} · {e.bairro}, {e.cidade}/{e.uf}
              </p>
              <p className="mt-1 text-xs text-[#00f5a0]">
                {(e.cortesias ?? []).length} cortesia(s) cadastrada(s)
              </p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

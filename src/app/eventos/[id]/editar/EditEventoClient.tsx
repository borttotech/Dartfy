"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { editEventoAction } from "@/app/actions/eventos";

interface EditEventoClientProps {
  eventoId: string;
  initialEstabelecimentoId: string;
  initialData: string;
  initialHora: string;
  estabelecimentos: Array<{
    id: string;
    nome: string;
    tipo: string;
    bairro: string;
    cidade: string;
  }>;
}

export function EditEventoClient({
  eventoId,
  initialEstabelecimentoId,
  initialData,
  initialHora,
  estabelecimentos,
}: EditEventoClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [estabelecimentoId, setEstabelecimentoId] = useState(initialEstabelecimentoId);
  const [data, setData] = useState(initialData);
  const [hora, setHora] = useState(initialHora);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await editEventoAction({
        eventoId,
        estabelecimentoId,
        data,
        hora,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/eventos/${eventoId}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Link
        href={`/eventos/${eventoId}`}
        className="inline-block text-xs font-semibold text-[#00e5ff] hover:underline"
      >
        ← Voltar ao Evento
      </Link>

      <form onSubmit={handleSubmit} className="glass-card-neon space-y-4 rounded-3xl p-5">
        <div>
          <p className="text-xs font-bold text-[#ff2d95]">ALTERAR MEET</p>
          <h1 className="mt-1 font-display text-xl font-extrabold text-white">
            Editar Local, Data ou Horário
          </h1>
          <p className="mt-1 text-xs text-white/75">
            Ao salvar alterações antes do pagamento, um <strong>novo link de convite</strong> será
            gerado e enviado para o seu WhatsApp.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-white/85">
            Estabelecimento
          </label>
          <select
            value={estabelecimentoId}
            onChange={(e) => setEstabelecimentoId(e.target.value)}
            className="input-neon"
          >
            {estabelecimentos.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#0d0a1e] text-white">
                {opt.nome} ({opt.tipo} · {opt.bairro})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/85">Data</label>
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className="input-neon"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/85">Horário</label>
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
          disabled={isPending}
          className="btn-neon-pink w-full rounded-2xl py-3.5 text-sm disabled:opacity-60"
        >
          {isPending ? "Salvando..." : "Salvar e Gerar Novo Link"}
        </button>
      </form>
    </div>
  );
}

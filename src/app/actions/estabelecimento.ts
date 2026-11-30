"use server";

import { revalidatePath } from "next/cache";
import { requireEstabelecimentoProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface QrValidationResult {
  ok: boolean;
  error?: string;
  usadoEm?: string;
  convidado?: { nome: string; whatsapp: string; foto_url: string | null };
  evento?: { id: string; data: string; hora: string };
  estabelecimento?: string;
  cortesias?: Array<{ id: string; descricao: string; condicao: string }>;
  validadoEm?: string;
}

export async function validateQrCodeAction(qrToken: string): Promise<QrValidationResult> {
  await requireEstabelecimentoProfile();
  const token = qrToken.trim().toUpperCase();
  if (!token) {
    return { ok: false, error: "Código QR vazio." };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("validar_qr_code", {
    p_qr_token: token,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  if (!data?.ok) {
    const map: Record<string, string> = {
      APENAS_ESTABELECIMENTO: "Sua conta não está vinculada a um estabelecimento.",
      QR_INVALIDO: "QR Code inválido ou não encontrado.",
      OUTRO_ESTABELECIMENTO: "Este QR Code pertence a outro estabelecimento.",
      EVENTO_NAO_PAGO: "O evento deste convidado ainda não foi pago.",
      QR_JA_USADO: "ATENÇÃO: Este QR Code já foi utilizado e está desabilitado!",
    };
    return {
      ok: false,
      error: map[String(data?.error)] ?? "Não foi possível validar o QR Code.",
      usadoEm: data?.usado_em ? String(data.usado_em) : undefined,
    };
  }

  revalidatePath("/estabelecimento");
  return {
    ok: true,
    convidado: data.convidado,
    evento: data.evento,
    estabelecimento: data.estabelecimento,
    cortesias: data.cortesias ?? [],
    validadoEm: data.validado_em,
  };
}

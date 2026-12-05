"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { buildInvitationLink, formatEventDate, formatEventTime } from "@/lib/format";
import { calcularValorEvento } from "@/lib/pricing";
import { createPixCharge, isMercadoPagoConfigured } from "@/lib/mercadopago";
import { generateQrDataUrl } from "@/lib/qr";
import { isEventoExpirado, syncEventosExpirados } from "@/lib/eventos-expiracao";
import { sendWhatsAppMessage, type WhatsAppSendResult } from "@/lib/whatsapp";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInviteCode8(): string {
  const bytes = randomBytes(8);
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return out;
}

function generateQrToken(): string {
  return randomBytes(16).toString("hex").toUpperCase();
}

export async function createEventoAction(input: {
  estabelecimentoId: string;
  data: string;
  hora: string;
}): Promise<
  | { ok: true; eventoId: string; inviteCode: string; delivery: WhatsAppSendResult }
  | { ok: false; error: string }
> {
  const profile = await requireProfile();

  if (!input.estabelecimentoId || !input.data || !input.hora) {
    return { ok: false, error: "Escolha o estabelecimento, a data e o horário." };
  }

  const supabase = await createServerSupabaseClient();
  const db = isSupabaseAdminConfigured ? createAdminClient() : supabase;

  const { data: est } = await db
    .from("estabelecimentos")
    .select("id, nome")
    .eq("id", input.estabelecimentoId)
    .maybeSingle();

  if (!est) {
    return { ok: false, error: "Estabelecimento não encontrado." };
  }

  const inviteCode = generateInviteCode8();

  const { data: evento, error: evErr } = await db
    .from("eventos")
    .insert({
      host_id: profile.id,
      estabelecimento_id: input.estabelecimentoId,
      data: input.data,
      hora: input.hora,
      invite_code: inviteCode,
    })
    .select("id, invite_code")
    .single();

  if (evErr || !evento) {
    return { ok: false, error: evErr?.message ?? "Erro ao criar o Meet." };
  }

  // Registra o próprio Host como primeiro confirmado com QR Code de uso único
  const { error: guestErr } = await db.from("evento_convidados").insert({
    evento_id: evento.id,
    user_id: profile.id,
    is_host: true,
    qr_token: generateQrToken(),
  });

  if (guestErr) {
    return { ok: false, error: guestErr.message };
  }

  const smartLink = buildInvitationLink(evento.invite_code);
  const message = `Bora pro Meet no ${est.nome} (${formatEventDate(input.data)} às ${formatEventTime(input.hora)})! Confirme sua presença no Dartfy e garanta sua cortesia:\n${smartLink}`;

  const delivery = await sendWhatsAppMessage({
    toWhatsApp11: profile.whatsapp,
    message,
    smartLink,
  });

  revalidatePath("/");
  return { ok: true, eventoId: evento.id, inviteCode: evento.invite_code, delivery };
}

export async function editEventoAction(input: {
  eventoId: string;
  estabelecimentoId: string;
  data: string;
  hora: string;
}): Promise<
  | { ok: true; inviteCode: string; delivery: WhatsAppSendResult }
  | { ok: false; error: string }
> {
  const profile = await requireProfile();
  await syncEventosExpirados();
  const supabase = await createServerSupabaseClient();
  const db = isSupabaseAdminConfigured ? createAdminClient() : supabase;

  const { data: evCheck } = await db
    .from("eventos")
    .select("data, feito")
    .eq("id", input.eventoId)
    .maybeSingle();

  if (evCheck && (evCheck.feito || isEventoExpirado(evCheck.data))) {
    return { ok: false, error: "Este evento já passou e foi encerrado." };
  }

  const { data, error } = await supabase.rpc("editar_evento", {
    p_evento_id: input.eventoId,
    p_estabelecimento_id: input.estabelecimentoId,
    p_data: input.data,
    p_hora: input.hora,
  });

  if (error || !data?.ok) {
    const code = data?.error;
    if (code === "EVENTO_JA_PAGO") {
      return { ok: false, error: "Este evento já foi pago e não pode mais ser alterado." };
    }
    return { ok: false, error: error?.message ?? "Não foi possível alterar o evento." };
  }

  const newCode = String(data.invite_code);
  const { data: est } = await supabase
    .from("estabelecimentos")
    .select("nome")
    .eq("id", input.estabelecimentoId)
    .maybeSingle();

  const smartLink = buildInvitationLink(newCode);
  const message = `Meet atualizado! Novo local/horário: ${est?.nome ?? "Estabelecimento"} (${formatEventDate(input.data)} às ${formatEventTime(input.hora)}). Novo link de convite Dartfy:\n${smartLink}`;

  const delivery = await sendWhatsAppMessage({
    toWhatsApp11: profile.whatsapp,
    message,
    smartLink,
  });

  revalidatePath(`/eventos/${input.eventoId}`);
  revalidatePath("/");
  return { ok: true, inviteCode: newCode, delivery };
}

export async function acceptInviteAction(
  inviteCode: string,
): Promise<{ ok: true; eventoId: string; alreadyConfirmed: boolean } | { ok: false; error: string }> {
  await requireProfile();
  await syncEventosExpirados();
  const supabase = await createServerSupabaseClient();

  if (isSupabaseAdminConfigured) {
    const admin = createAdminClient();
    const { data: ev } = await admin
      .from("eventos")
      .select("id, data, feito")
      .ilike("invite_code", inviteCode.trim())
      .maybeSingle();

    if (ev && (ev.feito || isEventoExpirado(ev.data))) {
      if (!ev.feito) {
        await admin.from("eventos").update({ feito: true }).eq("id", ev.id);
      }
      return {
        ok: false,
        error: "Este evento já aconteceu e o link de convite foi desabilitado.",
      };
    }
  }

  const { data, error } = await supabase.rpc("aceitar_convite", {
    p_code: inviteCode.trim().toUpperCase(),
  });

  if (error || !data?.ok) {
    if (data?.error === "EVENTO_EXPIRADO") {
      return {
        ok: false,
        error: "Este evento já aconteceu e o link de convite foi desabilitado.",
      };
    }
    if (data?.error === "EVENTO_JA_PAGO") {
      return { ok: false, error: "Este evento já foi pago e a lista está fechada." };
    }
    if (data?.error === "CONVITE_NAO_ENCONTRADO") {
      return { ok: false, error: "Convite não encontrado ou substituído por um link mais novo." };
    }
    return { ok: false, error: error?.message ?? "Não foi possível confirmar presença." };
  }

  revalidatePath("/");
  revalidatePath(`/eventos/${data.evento_id}`);
  return {
    ok: true,
    eventoId: String(data.evento_id),
    alreadyConfirmed: Boolean(data.already_confirmed),
  };
}

export async function generatePixAction(eventoId: string): Promise<
  | {
      ok: true;
      valorCentavos: number;
      copiaCola: string;
      qrDataUrl: string;
      mode: "mercado_pago" | "test";
    }
  | { ok: false; error: string }
> {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();
  const db = isSupabaseAdminConfigured ? createAdminClient() : supabase;

  const { data: evento } = await db
    .from("eventos")
    .select("id, host_id, data, pago, feito, estabelecimento:estabelecimentos(nome)")
    .eq("id", eventoId)
    .maybeSingle();

  if (!evento || evento.host_id !== profile.id) {
    return { ok: false, error: "Apenas o organizador (Host) pode gerar o Pix do evento." };
  }
  if (evento.feito || isEventoExpirado(evento.data)) {
    if (!evento.feito) {
      await db.from("eventos").update({ feito: true }).eq("id", eventoId);
    }
    return { ok: false, error: "Este evento já passou e foi encerrado." };
  }
  if (evento.pago) {
    return { ok: false, error: "Este evento já está pago!" };
  }

  const { count } = await db
    .from("evento_convidados")
    .select("id", { count: "exact", head: true })
    .eq("evento_id", eventoId);

  const pricing = calcularValorEvento(count ?? 1);
  const estObj = Array.isArray(evento.estabelecimento)
    ? evento.estabelecimento[0]
    : evento.estabelecimento;
  const venueName = estObj?.nome ?? "Dartfy Meet";

  if (isMercadoPagoConfigured) {
    try {
      const charge = await createPixCharge({
        idempotencyKey: `dartfy-${eventoId}-${pricing.valorCentavos}-${Date.now()}`,
        amountCents: pricing.valorCentavos,
        description: `Dartfy Meet - ${venueName} (${pricing.totalPessoas} pessoas)`,
        payerEmail: profile.email || `${profile.whatsapp}@dartfy.app`,
        externalReference: eventoId,
      });

      const qrDataUrl = charge.qrBase64
        ? `data:image/png;base64,${charge.qrBase64}`
        : await generateQrDataUrl(charge.copyPaste);

      const writer = isSupabaseAdminConfigured ? createAdminClient() : supabase;
      await writer
        .from("eventos")
        .update({
          valor_centavos: pricing.valorCentavos,
          mp_payment_id: charge.id,
          pix_copia_cola: charge.copyPaste,
          pix_qr_base64: qrDataUrl,
        })
        .eq("id", eventoId);

      revalidatePath(`/eventos/${eventoId}`);
      return {
        ok: true,
        valorCentavos: pricing.valorCentavos,
        copiaCola: charge.copyPaste,
        qrDataUrl,
        mode: "mercado_pago",
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Erro ao gerar cobrança Pix no Mercado Pago.",
      };
    }
  }

  // Modo teste MVP (quando MERCADO_PAGO_ACCESS_TOKEN ainda não foi configurado)
  const testPix = `00020126580014BR.GOV.BCB.PIX0136dartfy-mvp-teste-${eventoId.slice(0, 8)}520400005303986540${(pricing.valorCentavos / 100).toFixed(2)}5802BR5913DARTFY MVP6009SAO PAULO62070503***6304ABCD`;
  const qrDataUrl = await generateQrDataUrl(testPix);

  await db
    .from("eventos")
    .update({
      valor_centavos: pricing.valorCentavos,
      pix_copia_cola: testPix,
      pix_qr_base64: qrDataUrl,
    })
    .eq("id", eventoId);

  revalidatePath(`/eventos/${eventoId}`);
  return {
    ok: true,
    valorCentavos: pricing.valorCentavos,
    copiaCola: testPix,
    qrDataUrl,
    mode: "test",
  };
}

/** Confirmação simulada somente quando MERCADO_PAGO_ACCESS_TOKEN não está configurado (validação MVP). */
export async function confirmTestPixAction(
  eventoId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (isMercadoPagoConfigured) {
    return { ok: false, error: "Simulação desativada em produção (Mercado Pago ativo)." };
  }
  const profile = await requireProfile();
  const db = isSupabaseAdminConfigured ? createAdminClient() : await createServerSupabaseClient();

  const { error } = await db
    .from("eventos")
    .update({
      pago: true,
      pago_em: new Date().toISOString(),
    })
    .eq("id", eventoId)
    .eq("host_id", profile.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/eventos/${eventoId}`);
  revalidatePath("/");
  return { ok: true };
}

export async function rateEventoAction(
  eventoId: string,
  nota: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const profile = await requireProfile();
  const safeNota = Math.min(5, Math.max(1, Math.round(nota)));
  const db = isSupabaseAdminConfigured ? createAdminClient() : await createServerSupabaseClient();

  const { error } = await db
    .from("eventos")
    .update({ nota: safeNota, feito: true })
    .eq("id", eventoId)
    .eq("host_id", profile.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/eventos/${eventoId}`);
  revalidatePath("/");
  return { ok: true };
}

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "@/config/site";

/**
 * Integração Pix Transparente com o Mercado Pago (API REST oficial).
 * Somente servidor.
 */
const API = "https://api.mercadopago.com";
const getToken = () => process.env.MERCADO_PAGO_ACCESS_TOKEN ?? "";

export const isMercadoPagoConfigured = Boolean(process.env.MERCADO_PAGO_ACCESS_TOKEN);

export interface MpPaymentResponse {
  id: number;
  status: string;
  external_reference?: string | null;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
    };
  };
}

export async function createPixCharge(input: {
  idempotencyKey: string;
  amountCents: number;
  description: string;
  payerEmail: string;
  externalReference: string;
}) {
  const notificationUrl = SITE_URL.startsWith("https://")
    ? `${SITE_URL}/api/webhooks/mercado-pago`
    : undefined;

  const res = await fetch(`${API}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getToken()}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": input.idempotencyKey,
    },
    body: JSON.stringify({
      transaction_amount: Number((input.amountCents / 100).toFixed(2)),
      description: input.description.slice(0, 120),
      payment_method_id: "pix",
      payer: { email: input.payerEmail },
      external_reference: input.externalReference,
      notification_url: notificationUrl,
    }),
    cache: "no-store",
  });

  const raw = (await res.json()) as MpPaymentResponse & { message?: string };
  const copyPaste = raw.point_of_interaction?.transaction_data?.qr_code;
  const qrBase64 = raw.point_of_interaction?.transaction_data?.qr_code_base64 ?? null;

  if (!res.ok || !copyPaste) {
    throw new Error(
      `[mercado-pago] Falha ao gerar Pix (${res.status}): ${raw.message ?? "sem QR Code"}`,
    );
  }

  return {
    id: String(raw.id),
    copyPaste,
    qrBase64,
  };
}

export async function getMpPayment(id: string): Promise<MpPaymentResponse | null> {
  if (!isMercadoPagoConfigured) return null;
  const res = await fetch(`${API}/v1/payments/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
    cache: "no-store",
  });
  return res.ok ? ((await res.json()) as MpPaymentResponse) : null;
}

/**
 * Valida o cabeçalho x-signature do webhook ("ts=...,v1=...").
 * Manifesto: id:[data.id];request-id:[x-request-id];ts:[ts];
 */
export function isValidMpSignature(
  signature: string | null,
  requestId: string | null,
  dataId: string,
): boolean {
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET;
  if (!secret) return true;
  if (!signature) return false;
  const parts = Object.fromEntries(
    signature.split(",").map((p) => p.trim().split("=", 2) as [string, string]),
  );
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId ?? ""};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

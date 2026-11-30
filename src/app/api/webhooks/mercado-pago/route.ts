import { NextResponse } from "next/server";
import { getMpPayment, isMercadoPagoConfigured, isValidMpSignature } from "@/lib/mercadopago";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";

/**
 * Webhook instantâneo do Mercado Pago para confirmação de Pix.
 * Ao confirmar, trava o evento (`pago = true`) impossibilitando novos aceites ou edições.
 */
export async function POST(request: Request) {
  if (!isMercadoPagoConfigured || !isSupabaseAdminConfigured) {
    return NextResponse.json({ ok: true, ignored: "not_configured" });
  }

  const url = new URL(request.url);
  let body: { type?: string; action?: string; data?: { id?: string | number } } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? "");
  if (!dataId) {
    return NextResponse.json({ ok: true, ignored: "no_data_id" });
  }

  const sig = request.headers.get("x-signature");
  const reqId = request.headers.get("x-request-id");
  if (!isValidMpSignature(sig, reqId, dataId)) {
    return NextResponse.json({ ok: false, error: "invalid_signature" }, { status: 401 });
  }

  const payment = await getMpPayment(dataId);
  if (!payment) {
    return NextResponse.json({ ok: true, ignored: "payment_not_found" });
  }

  if (payment.status === "approved" && payment.external_reference) {
    const admin = createAdminClient();
    await admin
      .from("eventos")
      .update({
        pago: true,
        pago_em: new Date().toISOString(),
        mp_payment_id: String(payment.id),
      })
      .eq("id", payment.external_reference)
      .eq("pago", false);
  }

  return NextResponse.json({ ok: true, status: payment.status });
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "dartfy-mercado-pago-webhook" });
}

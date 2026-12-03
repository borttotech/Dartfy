import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMpPayment, isMercadoPagoConfigured } from "@/lib/mercadopago";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";

/**
 * Endpoint leve para polling da tela de Pix Transparente:
 * verifica no Supabase e, se ainda pendente com mp_payment_id, consulta o Mercado Pago
 * para garantir confirmação instantânea mesmo se o webhook atrasar.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = isSupabaseAdminConfigured ? createAdminClient() : supabase;
  const { data: evento } = await db
    .from("eventos")
    .select("id, pago, pago_em, mp_payment_id")
    .eq("id", id)
    .maybeSingle();

  if (!evento) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (!evento.pago && evento.mp_payment_id && isMercadoPagoConfigured && isSupabaseAdminConfigured) {
    const mp = await getMpPayment(evento.mp_payment_id);
    if (mp?.status === "approved") {
      const admin = createAdminClient();
      const now = new Date().toISOString();
      await admin
        .from("eventos")
        .update({ pago: true, pago_em: now })
        .eq("id", evento.id);
      return NextResponse.json({ pago: true, pago_em: now });
    }
  }

  return NextResponse.json({ pago: evento.pago, pago_em: evento.pago_em });
}

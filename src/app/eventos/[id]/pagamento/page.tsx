import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";
import { calcularValorEvento } from "@/lib/pricing";
import { isEventoExpirado, syncEventosExpirados } from "@/lib/eventos-expiracao";
import { AppShell } from "@/components/layout/AppShell";
import { PagamentoPixClient } from "./PagamentoPixClient";

interface PagamentoPageProps {
  params: Promise<{ id: string }>;
}

export default async function PagamentoPage({ params }: PagamentoPageProps) {
  const { id } = await params;
  const profile = await requireProfile();
  await syncEventosExpirados();
  const db = isSupabaseAdminConfigured ? createAdminClient() : await createServerSupabaseClient();

  const { data: evento } = await db
    .from("eventos")
    .select(
      `
      id,
      host_id,
      data,
      pago,
      feito,
      pix_copia_cola,
      pix_qr_base64,
      estabelecimento:estabelecimentos (nome)
    `,
    )
    .eq("id", id)
    .maybeSingle();

  if (!evento) notFound();
  if (evento.host_id !== profile.id || evento.feito || isEventoExpirado(evento.data)) {
    redirect(`/eventos/${id}`);
  }
  if (evento.pago) redirect(`/eventos/${id}/qrcode`);

  const { count } = await db
    .from("evento_convidados")
    .select("id", { count: "exact", head: true })
    .eq("evento_id", id);

  const pricing = calcularValorEvento(count ?? 1);
  const estObj = Array.isArray(evento.estabelecimento)
    ? evento.estabelecimento[0]
    : evento.estabelecimento;

  return (
    <AppShell profile={profile}>
      <PagamentoPixClient
        eventoId={evento.id}
        estabelecimentoNome={estObj?.nome ?? "Estabelecimento"}
        pricing={pricing}
        isMpConfigured={isMercadoPagoConfigured}
        initialPix={
          evento.pix_copia_cola && evento.pix_qr_base64
            ? {
                copiaCola: evento.pix_copia_cola,
                qrDataUrl: evento.pix_qr_base64,
                mode: isMercadoPagoConfigured ? "mercado_pago" : "test",
              }
            : null
        }
      />
    </AppShell>
  );
}

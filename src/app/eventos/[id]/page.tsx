import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isMercadoPagoConfigured } from "@/lib/mercadopago";
import { generateQrDataUrl } from "@/lib/qr";
import { calcularValorEvento } from "@/lib/pricing";
import { AppShell } from "@/components/layout/AppShell";
import { EventoDetailClient } from "./EventoDetailClient";
import type { Cortesia, Estabelecimento } from "@/lib/types";

interface EventoPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventoPage({ params }: EventoPageProps) {
  const { id } = await params;
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const { data: evento } = await supabase
    .from("eventos")
    .select(
      `
      *,
      estabelecimento:estabelecimentos (*, cortesias(*)),
      host:users!eventos_host_id_fkey (id, nome, foto_url),
      convidados:evento_convidados (
        id,
        user_id,
        is_host,
        confirmado_em,
        qr_token,
        qr_usado,
        qr_usado_em,
        user:users!evento_convidados_user_id_fkey (id, nome, foto_url)
      )
    `,
    )
    .eq("id", id)
    .maybeSingle();

  if (!evento) {
    notFound();
  }

  const { data: allEsts } = await supabase
    .from("estabelecimentos")
    .select("id, nome, tipo, bairro, cidade")
    .eq("ativo", true)
    .order("nome");

  const estRaw = Array.isArray(evento.estabelecimento)
    ? evento.estabelecimento[0]
    : evento.estabelecimento;
  const hostRaw = Array.isArray(evento.host) ? evento.host[0] : evento.host;

  const convidadosRaw = (evento.convidados ?? []) as Array<{
    id: string;
    user_id: string;
    is_host: boolean;
    confirmado_em: string;
    qr_token: string;
    qr_usado: boolean;
    qr_usado_em: string | null;
    user: { id: string; nome: string; foto_url: string | null } | Array<{ id: string; nome: string; foto_url: string | null }>;
  }>;

  const convidados = convidadosRaw.map((c) => {
    const u = Array.isArray(c.user) ? c.user[0] : c.user;
    return {
      id: c.id,
      user_id: c.user_id,
      is_host: c.is_host,
      confirmado_em: c.confirmado_em,
      qr_token: c.qr_token,
      qr_usado: c.qr_usado,
      qr_usado_em: c.qr_usado_em,
      nome: u?.nome ?? "Convidado",
      foto_url: u?.foto_url ?? null,
    };
  });

  const myGuest = convidados.find((c) => c.user_id === profile.id) ?? null;
  const myQrDataUrl =
    evento.pago && myGuest && !myGuest.qr_usado
      ? await generateQrDataUrl(myGuest.qr_token)
      : null;

  const pricing = calcularValorEvento(convidados.length);

  return (
    <AppShell profile={profile}>
      <EventoDetailClient
        evento={{
          id: evento.id,
          host_id: evento.host_id,
          estabelecimento_id: evento.estabelecimento_id,
          data: evento.data,
          hora: evento.hora,
          invite_code: evento.invite_code,
          pago: Boolean(evento.pago),
          feito: Boolean(evento.feito),
          nota: evento.nota,
          pix_copia_cola: evento.pix_copia_cola,
          pix_qr_base64: evento.pix_qr_base64,
        }}
        estabelecimento={estRaw as Estabelecimento & { cortesias: Cortesia[] }}
        hostNome={hostRaw?.nome ?? "Organizador"}
        convidados={convidados}
        myGuest={myGuest}
        myQrDataUrl={myQrDataUrl}
        isHost={evento.host_id === profile.id}
        pricing={pricing}
        isMpConfigured={isMercadoPagoConfigured}
        estabelecimentosOptions={(allEsts ?? []) as Array<{ id: string; nome: string; tipo: string; bairro: string; cidade: string }>}
      />
    </AppShell>
  );
}

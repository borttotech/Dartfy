import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { calcularValorEvento } from "@/lib/pricing";
import { isEventoExpirado, syncEventosExpirados } from "@/lib/eventos-expiracao";
import { AppShell } from "@/components/layout/AppShell";
import { EventoDetailClient } from "./EventoDetailClient";
import type { Cortesia, Estabelecimento } from "@/lib/types";

interface EventoPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventoPage({ params }: EventoPageProps) {
  const { id } = await params;
  const profile = await requireProfile();
  await syncEventosExpirados();
  const db = isSupabaseAdminConfigured ? createAdminClient() : await createServerSupabaseClient();

  const { data: evento } = await db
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
        qr_usado,
        user:users!evento_convidados_user_id_fkey (id, nome, foto_url)
      )
    `,
    )
    .eq("id", id)
    .maybeSingle();

  if (!evento) {
    notFound();
  }

  const estRaw = Array.isArray(evento.estabelecimento)
    ? evento.estabelecimento[0]
    : evento.estabelecimento;
  const hostRaw = Array.isArray(evento.host) ? evento.host[0] : evento.host;

  const convidadosRaw = (evento.convidados ?? []) as Array<{
    id: string;
    user_id: string;
    is_host: boolean;
    confirmado_em: string;
    qr_usado: boolean;
    user:
      | { id: string; nome: string; foto_url: string | null }
      | Array<{ id: string; nome: string; foto_url: string | null }>;
  }>;

  const convidados = convidadosRaw.map((c) => {
    const u = Array.isArray(c.user) ? c.user[0] : c.user;
    return {
      id: c.id,
      user_id: c.user_id,
      is_host: c.is_host,
      confirmado_em: c.confirmado_em,
      qr_usado: c.qr_usado,
      nome: u?.nome ?? "Convidado",
      foto_url: u?.foto_url ?? null,
    };
  });

  const myGuest = convidados.find((c) => c.user_id === profile.id) ?? null;
  const isVenueAgent =
    profile.status === "Estabelecimento" && profile.estabelecimento_id === evento.estabelecimento_id;
  if (evento.host_id !== profile.id && !myGuest && !isVenueAgent) {
    notFound();
  }
  const pricing = calcularValorEvento(convidados.length);

  return (
    <AppShell profile={profile}>
      <EventoDetailClient
        evento={{
          id: evento.id,
          data: evento.data,
          hora: evento.hora,
          invite_code: evento.invite_code,
          pago: Boolean(evento.pago),
          feito: Boolean(evento.feito) || isEventoExpirado(evento.data),
          nota: evento.nota,
        }}
        estabelecimento={estRaw as Estabelecimento & { cortesias: Cortesia[] }}
        hostNome={hostRaw?.nome ?? "Organizador"}
        convidados={convidados}
        isParticipant={Boolean(myGuest)}
        myQrUsado={Boolean(myGuest?.qr_usado)}
        isHost={evento.host_id === profile.id}
        valorFormatado={pricing.valorFormatado}
      />
    </AppShell>
  );
}

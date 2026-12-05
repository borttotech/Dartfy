import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { isEventoExpirado, syncEventosExpirados } from "@/lib/eventos-expiracao";
import { AppShell } from "@/components/layout/AppShell";
import { EditEventoClient } from "./EditEventoClient";

interface EditarEventoPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditarEventoPage({ params }: EditarEventoPageProps) {
  const { id } = await params;
  const profile = await requireProfile();
  await syncEventosExpirados();
  const db = isSupabaseAdminConfigured ? createAdminClient() : await createServerSupabaseClient();

  const { data: evento } = await db
    .from("eventos")
    .select("id, host_id, estabelecimento_id, data, hora, pago, feito")
    .eq("id", id)
    .maybeSingle();

  if (!evento) notFound();
  if (evento.host_id !== profile.id || evento.pago || evento.feito || isEventoExpirado(evento.data)) {
    redirect(`/eventos/${id}`);
  }

  const { data: ests } = await db
    .from("estabelecimentos")
    .select("id, nome, tipo, bairro, cidade")
    .eq("ativo", true)
    .order("nome");

  return (
    <AppShell profile={profile}>
      <EditEventoClient
        eventoId={evento.id}
        initialEstabelecimentoId={evento.estabelecimento_id}
        initialData={evento.data}
        initialHora={String(evento.hora).slice(0, 5)}
        estabelecimentos={
          (ests ?? []) as Array<{
            id: string;
            nome: string;
            tipo: string;
            bairro: string;
            cidade: string;
          }>
        }
      />
    </AppShell>
  );
}

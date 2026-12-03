import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { generateQrDataUrl } from "@/lib/qr";
import { formatEventDate, formatEventTime } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";

interface QrCodePageProps {
  params: Promise<{ id: string }>;
}

export default async function EventoQrCodePage({ params }: QrCodePageProps) {
  const { id } = await params;
  const profile = await requireProfile();
  const db = isSupabaseAdminConfigured ? createAdminClient() : await createServerSupabaseClient();

  const { data: evento } = await db
    .from("eventos")
    .select(
      `
      id,
      data,
      hora,
      pago,
      estabelecimento:estabelecimentos (nome, bairro, cidade)
    `,
    )
    .eq("id", id)
    .maybeSingle();

  if (!evento) notFound();
  if (!evento.pago) redirect(`/eventos/${id}`);

  const { data: myGuest } = await db
    .from("evento_convidados")
    .select("qr_token, qr_usado, qr_usado_em")
    .eq("evento_id", id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!myGuest) redirect(`/eventos/${id}`);

  const estObj = Array.isArray(evento.estabelecimento)
    ? evento.estabelecimento[0]
    : evento.estabelecimento;
  const qrDataUrl = !myGuest.qr_usado ? await generateQrDataUrl(myGuest.qr_token) : null;

  return (
    <AppShell profile={profile}>
      <div className="space-y-4">
        <Link
          href={`/eventos/${id}`}
          className="inline-block text-xs font-semibold text-[#00e5ff] hover:underline"
        >
          ← Voltar ao Evento
        </Link>

        <section className="glass-card-neon rounded-3xl p-6 text-center">
          <span className="rounded-full bg-[#00f5a0]/20 px-3 py-1 text-xs font-bold text-[#00f5a0]">
            PASSAPORTE DE CORTESIA
          </span>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-white">
            {estObj?.nome ?? "Estabelecimento"}
          </h1>
          <p className="mt-1 text-xs text-[#00e5ff]">
            {formatEventDate(evento.data)} · {formatEventTime(evento.hora)}
          </p>

          {myGuest.qr_usado ? (
            <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-5 text-xs text-amber-100">
              <p className="font-display text-lg font-bold">✓ Cortesia já resgatada</p>
              <p className="mt-1.5 opacity-85">
                Este QR Code já foi lido pelo estabelecimento e desabilitado automaticamente.
              </p>
            </div>
          ) : (
            <>
              <p className="mt-3 text-xs text-white/80">
                Apresente este QR Code ao garçom ou caixa do estabelecimento. Ele é de{" "}
                <strong>uso único</strong> e será desabilitado após a leitura.
              </p>
              {qrDataUrl && (
                <div className="mx-auto mt-5 inline-block rounded-3xl bg-white p-3.5 shadow-[0_0_32px_rgba(0,229,255,0.35)]">
                  <img
                    src={qrDataUrl}
                    alt="QR Code de Cortesia Dartfy"
                    className="h-60 w-60 object-contain"
                  />
                </div>
              )}
              <p className="mt-4 font-mono text-xs tracking-widest text-white/65">
                CÓDIGO: {myGuest.qr_token}
              </p>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}

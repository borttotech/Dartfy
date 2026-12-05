"use server";

import { revalidatePath } from "next/cache";
import { requireEmbaixadorProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/env";
import { normalizeWhatsApp } from "@/lib/format";
import type { EstabelecimentoTipo } from "@/lib/types";

async function uploadPublicImage(bucket: "logos" | "cortesias", filePath: string, file: File) {
  const storageClient = isSupabaseAdminConfigured
    ? createAdminClient()
    : await createServerSupabaseClient();

  if (isSupabaseAdminConfigured) {
    // Garante que o bucket exista automaticamente (evita "Bucket not found")
    await storageClient.storage
      .createBucket(bucket, {
        public: true,
        fileSizeLimit: 5 * 1024 * 1024,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      })
      .catch(() => undefined);
  }

  const { error: upErr } = await storageClient.storage
    .from(bucket)
    .upload(filePath, file, { upsert: true, contentType: file.type || "image/jpeg" });

  if (upErr) {
    return { ok: false as const, error: upErr.message };
  }

  const { data: pub } = storageClient.storage.from(bucket).getPublicUrl(filePath);
  return { ok: true as const, publicUrl: pub.publicUrl };
}

export async function createEstabelecimentoAction(
  formData: FormData,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const profile = await requireEmbaixadorProfile();
  const supabase = await createServerSupabaseClient();

  const nome = String(formData.get("nome") ?? "").trim();
  const cnpj = String(formData.get("cnpj") ?? "").trim();
  const nomeContato = String(formData.get("nome_contato") ?? "").trim();
  const whatsapp = normalizeWhatsApp(String(formData.get("whatsapp") ?? ""));
  const endereco = String(formData.get("endereco") ?? "").trim();
  const bairro = String(formData.get("bairro") ?? "").trim();
  const cidade = String(formData.get("cidade") ?? "").trim();
  const uf = String(formData.get("uf") ?? "SP").trim().toUpperCase().slice(0, 2);
  const tipoRaw = String(formData.get("tipo") ?? "Bar");
  const redesRaw = String(formData.get("redes_sociais") ?? "");

  if (!nome || !cnpj || !nomeContato || !whatsapp || !endereco || !bairro || !cidade) {
    return { ok: false, error: "Preencha todos os campos obrigatórios do estabelecimento." };
  }

  const tipo: EstabelecimentoTipo =
    tipoRaw === "Restaurante" || tipoRaw === "Balada" || tipoRaw === "Cafeteria" ? tipoRaw : "Bar";

  const redesSociais = redesRaw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let logoUrl: string | null = null;
  const logoFile = formData.get("logo");
  if (logoFile instanceof File && logoFile.size > 0) {
    if (logoFile.size > 5 * 1024 * 1024) {
      return { ok: false, error: "A logo deve ter no máximo 5 MB." };
    }
    const ext = logoFile.name.split(".").pop()?.toLowerCase() || "png";
    const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "png";
    const filePath = `${profile.id}/logo-${Date.now()}.${safeExt}`;

    const uploaded = await uploadPublicImage("logos", filePath, logoFile);
    if (!uploaded.ok) {
      return { ok: false, error: `Erro ao enviar logo: ${uploaded.error}` };
    }
    logoUrl = uploaded.publicUrl;
  }

  const db = isSupabaseAdminConfigured ? createAdminClient() : supabase;

  const insertPayload: Record<string, unknown> = {
    nome,
    cnpj,
    nome_contato: nomeContato,
    whatsapp,
    endereco,
    bairro,
    cidade,
    uf,
    redes_sociais: redesSociais,
    tipo,
    embaixador_id: profile.id,
  };
  if (logoUrl) {
    insertPayload.logo_url = logoUrl;
  }

  let { data, error } = await db
    .from("estabelecimentos")
    .insert(insertPayload)
    .select("id")
    .single();

  // Fallback se a coluna logo_url ainda não tiver sido criada pela migration incremental
  if (error && logoUrl && error.message.toLowerCase().includes("logo_url")) {
    delete insertPayload.logo_url;
    const retry = await db
      .from("estabelecimentos")
      .insert(insertPayload)
      .select("id")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Erro ao cadastrar estabelecimento." };
  }

  // Se o Embaixador já informou uma cortesia inicial junto com o parceiro, cadastra na hora
  const cortesiaDescricao = String(formData.get("cortesia_descricao") ?? "").trim();
  const cortesiaCondicao = String(formData.get("cortesia_condicao") ?? "").trim();
  if (cortesiaDescricao) {
    let cortesiaFotoUrl: string | null = null;
    const cortesiaFoto = formData.get("cortesia_foto");
    if (cortesiaFoto instanceof File && cortesiaFoto.size > 0 && cortesiaFoto.size <= 5 * 1024 * 1024) {
      const ext = cortesiaFoto.name.split(".").pop()?.toLowerCase() || "jpg";
      const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
      const filePath = `${data.id}/cortesia-${Date.now()}.${safeExt}`;
      const uploaded = await uploadPublicImage("cortesias", filePath, cortesiaFoto);
      if (uploaded.ok) {
        cortesiaFotoUrl = uploaded.publicUrl;
      }
    }

    await db.from("cortesias").insert({
      estabelecimento_id: data.id,
      descricao: cortesiaDescricao,
      condicao: cortesiaCondicao,
      foto_url: cortesiaFotoUrl,
    });
  }

  revalidatePath("/embaixador");
  revalidatePath("/criar");
  return { ok: true, id: data.id };
}

export async function createCortesiaAction(
  formData: FormData,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireEmbaixadorProfile();
  const supabase = await createServerSupabaseClient();

  const estabelecimentoId = String(formData.get("estabelecimento_id") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim();
  const condicao = String(formData.get("condicao") ?? "").trim();

  if (!estabelecimentoId || !descricao) {
    return { ok: false, error: "Selecione o estabelecimento e informe a descrição da cortesia." };
  }

  let fotoUrl: string | null = null;
  const fotoFile = formData.get("foto");
  if (fotoFile instanceof File && fotoFile.size > 0) {
    if (fotoFile.size > 5 * 1024 * 1024) {
      return { ok: false, error: "A imagem da cortesia deve ter no máximo 5 MB." };
    }
    const ext = fotoFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
    const filePath = `${estabelecimentoId}/cortesia-${Date.now()}.${safeExt}`;

    const uploaded = await uploadPublicImage("cortesias", filePath, fotoFile);
    if (!uploaded.ok) {
      return { ok: false, error: `Erro ao enviar foto: ${uploaded.error}` };
    }
    fotoUrl = uploaded.publicUrl;
  }

  const db = isSupabaseAdminConfigured ? createAdminClient() : supabase;
  const { error } = await db.from("cortesias").insert({
    estabelecimento_id: estabelecimentoId,
    descricao,
    condicao,
    foto_url: fotoUrl,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/embaixador");
  revalidatePath("/criar");
  return { ok: true };
}

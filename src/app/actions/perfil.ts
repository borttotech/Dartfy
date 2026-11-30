"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { SexoTipo } from "@/lib/types";

export async function updateProfileAction(
  formData: FormData,
): Promise<{ ok: true; onboarded: boolean } | { ok: false; error: string }> {
  const profile = await requireProfile();
  const supabase = await createServerSupabaseClient();

  const nome = String(formData.get("nome") ?? "").trim();
  const sexoRaw = String(formData.get("sexo") ?? "").trim();
  const dataNascimento = String(formData.get("data_nascimento") ?? "").trim() || null;
  const email = String(formData.get("email") ?? "").trim() || null;
  const cpf = String(formData.get("cpf") ?? "").replace(/\D/g, "") || null;
  const cidade = String(formData.get("cidade") ?? "").trim() || null;
  const uf = String(formData.get("uf") ?? "").trim().toUpperCase().slice(0, 2) || null;
  const preferencias = formData
    .getAll("preferencias")
    .map((v) => String(v).trim())
    .filter(Boolean);

  if (nome.length < 2) {
    return { ok: false, error: "Informe seu nome." };
  }

  let fotoUrl = profile.foto_url;
  const fotoFile = formData.get("foto");
  if (fotoFile instanceof File && fotoFile.size > 0) {
    if (fotoFile.size > 5 * 1024 * 1024) {
      return { ok: false, error: "A foto deve ter no máximo 5 MB." };
    }
    const ext = fotoFile.name.split(".").pop()?.toLowerCase() || "jpg";
    const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
    const filePath = `${profile.id}/avatar-${Date.now()}.${safeExt}`;

    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(filePath, fotoFile, { upsert: true, contentType: fotoFile.type || "image/jpeg" });

    if (uploadErr) {
      return { ok: false, error: `Erro ao enviar foto: ${uploadErr.message}` };
    }

    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(filePath);
    fotoUrl = pub.publicUrl;
  }

  const sexo: SexoTipo | null =
    sexoRaw === "Masculino" || sexoRaw === "Feminino" || sexoRaw === "Outro" ? sexoRaw : null;

  const onboarded = Boolean(nome && email && cpf && dataNascimento && cidade && uf);

  const { error } = await supabase
    .from("users")
    .update({
      nome,
      sexo,
      data_nascimento: dataNascimento,
      email,
      cpf,
      cidade,
      uf,
      preferencias,
      foto_url: fotoUrl,
      onboarded,
    })
    .eq("id", profile.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/perfil");
  revalidatePath("/");
  return { ok: true, onboarded };
}

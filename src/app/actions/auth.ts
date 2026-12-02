"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/env";
import {
  buildInvitationLink,
  buildSignUpInvitationLink,
  buildSignUpLink,
  isValidWhatsApp,
  normalizeWhatsApp,
  whatsappToAuthEmail,
} from "@/lib/format";
import { sendWhatsAppMessage, type WhatsAppSendResult } from "@/lib/whatsapp";

export type CheckWhatsAppResult =
  | { ok: true; exists: true; whatsapp: string }
  | { ok: true; exists: false; whatsapp: string; delivery: WhatsAppSendResult }
  | { ok: false; error: string };

export async function checkWhatsAppAction(
  whatsappRaw: string,
  inviteCode?: string,
): Promise<CheckWhatsAppResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: "Supabase não configurado neste ambiente." };
  }

  const whatsapp = normalizeWhatsApp(whatsappRaw);
  if (!isValidWhatsApp(whatsapp)) {
    return { ok: false, error: "Informe um WhatsApp válido com DDD (11 dígitos)." };
  }

  const supabase = await createServerSupabaseClient();
  const { data: exists, error } = await supabase.rpc("check_whatsapp_exists", {
    p_whatsapp: whatsapp,
  });

  if (error) {
    return { ok: false, error: "Não foi possível verificar o número. Verifique se a migration v2 foi executada no Supabase." };
  }

  if (exists) {
    return { ok: true, exists: true, whatsapp };
  }

  // Usuário não cadastrado: gera SmartLink com parâmetro único e envia no WhatsApp
  const cleanCode = inviteCode?.trim().toUpperCase();
  const smartLink =
    cleanCode && cleanCode.length === 8
      ? buildSignUpInvitationLink(whatsapp, cleanCode)
      : buildSignUpLink(whatsapp);

  const message = cleanCode
    ? `Você recebeu um convite no Dartfy! Crie sua conta e confirme presença pelo link:\n${smartLink}`
    : `Bem-vindo ao Dartfy! Conclua seu cadastro rapidinho pelo link:\n${smartLink}`;

  const delivery = await sendWhatsAppMessage({
    toWhatsApp11: whatsapp,
    message,
    smartLink,
  });

  return { ok: true, exists: false, whatsapp, delivery };
}

export async function loginWithPasswordAction(input: {
  whatsapp: string;
  password: string;
  inviteCode?: string;
}): Promise<{ ok: true; redirectTo: string } | { ok: false; error: string }> {
  const whatsapp = normalizeWhatsApp(input.whatsapp);
  if (!isValidWhatsApp(whatsapp)) {
    return { ok: false, error: "Número de WhatsApp inválido." };
  }
  if (!input.password || input.password.length < 4) {
    return { ok: false, error: "Digite sua senha." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: whatsappToAuthEmail(whatsapp),
    password: input.password,
  });

  if (error) {
    return { ok: false, error: "Senha incorreta ou usuário não encontrado." };
  }

  revalidatePath("/", "layout");
  const cleanCode = input.inviteCode?.trim().toUpperCase();
  const redirectTo = cleanCode && cleanCode.length === 8 ? `/convite?Invitation=${cleanCode}` : "/";
  return { ok: true, redirectTo };
}

export async function completeSignUpAction(input: {
  whatsapp: string;
  nome: string;
  password: string;
  inviteCode?: string;
}): Promise<{ ok: true; redirectTo: string } | { ok: false; error: string }> {
  const whatsapp = normalizeWhatsApp(input.whatsapp);
  const nome = input.nome.trim();
  const password = input.password;

  if (!isValidWhatsApp(whatsapp)) {
    return { ok: false, error: "WhatsApp inválido (11 dígitos com DDD)." };
  }
  if (nome.length < 2) {
    return { ok: false, error: "Informe como você quer ser chamado (mínimo 2 letras)." };
  }
  if (password.length < 6) {
    return { ok: false, error: "Crie uma senha com pelo menos 6 caracteres." };
  }
  if (!isSupabaseAdminConfigured) {
    return {
      ok: false,
      error: "SUPABASE_SECRET_KEY não configurada no servidor. Adicione a chave secreta do Supabase para liberar o cadastro.",
    };
  }

  const admin = createAdminClient();
  const authEmail = whatsappToAuthEmail(whatsapp);

  // 1. Cria o usuário no Supabase Auth com e-mail sintético confirmado
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email: authEmail,
    password,
    email_confirm: true,
    user_metadata: { nome, whatsapp },
  });

  if (createErr || !created.user) {
    if (createErr?.message?.toLowerCase().includes("already")) {
      return { ok: false, error: "Este WhatsApp já está cadastrado. Volte e entre com sua senha." };
    }
    return { ok: false, error: createErr?.message ?? "Erro ao criar conta." };
  }

  // 2. Insere o perfil na tabela dartfy.users
  const { error: profileErr } = await admin.from("users").insert({
    id: created.user.id,
    nome,
    whatsapp,
    status: "Normal",
  });

  if (profileErr) {
    // Limpa auth.users se falhar o perfil
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, error: `Erro ao salvar perfil: ${profileErr.message}` };
  }

  // 3. Faz login imediato com sessão persistente
  const supabase = await createServerSupabaseClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });

  if (signInErr) {
    return { ok: false, error: "Conta criada, mas falhou ao iniciar sessão. Tente entrar com sua senha." };
  }

  revalidatePath("/", "layout");

  // 4. Se veio de SignUpInvitation, já encaminha para a página dedicada do convite
  const cleanCode = input.inviteCode?.trim().toUpperCase();
  if (cleanCode && cleanCode.length === 8) {
    return { ok: true, redirectTo: `/convite?Invitation=${cleanCode}` };
  }

  return { ok: true, redirectTo: "/" };
}

export async function sendReloginSmartLinkAction(
  whatsappRaw: string,
  inviteCode?: string,
): Promise<{ ok: true; delivery: WhatsAppSendResult } | { ok: false; error: string }> {
  const whatsapp = normalizeWhatsApp(whatsappRaw);
  if (!isValidWhatsApp(whatsapp)) {
    return { ok: false, error: "WhatsApp inválido." };
  }

  const cleanCode = inviteCode?.trim().toUpperCase();
  const smartLink =
    cleanCode && cleanCode.length === 8
      ? buildInvitationLink(cleanCode)
      : `${process.env.NEXT_PUBLIC_SITE_URL || "https://dartfy.netlify.app"}/`;

  const delivery = await sendWhatsAppMessage({
    toWhatsApp11: whatsapp,
    message: `Acesse novamente o Dartfy pelo seu SmartLink:\n${smartLink}`,
    smartLink,
  });

  return { ok: true, delivery };
}

export async function signOutAction() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

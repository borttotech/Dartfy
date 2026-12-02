import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SignUpClient } from "./SignUpClient";
import type { PublicInviteData } from "@/lib/types";

interface CadastroPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(val: string | string[] | undefined): string | undefined {
  if (Array.isArray(val)) return val[0];
  return val;
}

export default async function CadastroPage({ searchParams }: CadastroPageProps) {
  const params = await searchParams;
  const signUpParam = firstParam(params.SignUp ?? params.signup);
  const signUpInvitationParam = firstParam(params.SignUpInvitation ?? params.signupinvitation);

  let prefilledWhatsApp = "";
  let inviteCode: string | undefined;

  if (signUpInvitationParam && signUpInvitationParam.length >= 19) {
    prefilledWhatsApp = signUpInvitationParam.slice(0, 11);
    inviteCode = signUpInvitationParam.slice(11, 19).toUpperCase();
  } else if (signUpParam && signUpParam.length >= 11) {
    prefilledWhatsApp = signUpParam.slice(0, 11);
  } else {
    redirect("/entrar");
  }

  const profile = await getCurrentProfile();
  if (profile) {
    redirect(inviteCode ? `/convite?Invitation=${inviteCode}` : "/");
  }

  let invitePreview: PublicInviteData | null = null;
  if (inviteCode && isSupabaseConfigured) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase.rpc("get_evento_por_codigo", { p_code: inviteCode });
    if (data) invitePreview = data as PublicInviteData;
  }

  return (
    <SignUpClient
      prefilledWhatsApp={prefilledWhatsApp}
      inviteCode={inviteCode}
      invitePreview={invitePreview}
    />
  );
}

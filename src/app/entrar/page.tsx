import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginClient } from "./LoginClient";
import type { PublicInviteData } from "@/lib/types";

interface EntrarPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function EntrarPage({ searchParams }: EntrarPageProps) {
  const params = await searchParams;
  const rawInv = params.Invitation ?? params.invitation;
  const inviteCode = (Array.isArray(rawInv) ? rawInv[0] : rawInv)?.slice(0, 8).toUpperCase();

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

  return <LoginClient inviteCode={inviteCode} invitePreview={invitePreview} />;
}

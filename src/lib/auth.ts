import "server-only";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/env";
import type { UserProfile } from "./types";

export async function getCurrentProfile(): Promise<UserProfile | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return (data as UserProfile | null) ?? null;
}

export async function requireProfile(): Promise<UserProfile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/");
  }
  return profile;
}

export async function requireEstabelecimentoProfile(): Promise<UserProfile> {
  const profile = await requireProfile();
  if (profile.status !== "Estabelecimento") {
    redirect("/");
  }
  return profile;
}

export async function requireEmbaixadorProfile(): Promise<UserProfile> {
  const profile = await requireProfile();
  if (profile.status !== "Embaixador") {
    redirect("/");
  }
  return profile;
}

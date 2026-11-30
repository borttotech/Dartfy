import { requireProfile } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileForm } from "./ProfileForm";

export default async function PerfilPage() {
  const profile = await requireProfile();

  return (
    <AppShell profile={profile}>
      <ProfileForm profile={profile} />
    </AppShell>
  );
}

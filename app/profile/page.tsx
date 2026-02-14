import { ProfileSettingsForm } from "@/components/profile-settings-form";
import { getOrCreateProfile, requireAppUser } from "@/lib/server/auth-user";
import type { ProfileSettingsResponse } from "@/lib/types/profile";

export default async function ProfilePage() {
  const appUser = await requireAppUser();
  const profile = await getOrCreateProfile(appUser.id);

  const initialProfile: ProfileSettingsResponse = {
    defaultModel: profile.defaultModel as ProfileSettingsResponse["defaultModel"],
    defaultTheme: profile.defaultTheme,
    defaultSystemPrompt: profile.defaultSystemPrompt,
    apiKeyConfigured: Boolean(profile.encryptedApiKey),
    apiKeyLast4: profile.apiKeyLast4,
    apiKeyProvider: profile.apiKeyProvider,
  };

  return <ProfileSettingsForm initialProfile={initialProfile} />;
}

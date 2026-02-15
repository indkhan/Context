import { defaultModel, modelID } from "@/ai/providers";
import { ChatConversation } from "@/components/chat-conversation";
import { getOrCreateProfile, getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { redirect } from "next/navigation";

export default async function ChatLandingPage() {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    redirect("/");
  }

  const profile = await getOrCreateProfile(appUser.id);

  return (
    <ChatConversation
      chatId={null}
      initialMessages={[]}
      initialSelectedModel={(profile.defaultModel || defaultModel) as modelID}
    />
  );
}

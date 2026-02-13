import { defaultModel, modelID } from "@/ai/providers";
import { prisma } from "@/lib/prisma";
import { getOrCreateProfile, getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { redirect } from "next/navigation";

export default async function ChatLandingPage() {
  const appUser = await getOrCreateUserFromClerk();
  if (!appUser) {
    redirect("/");
  }

  const latestChat = await prisma.chat.findFirst({
    where: { userId: appUser.id, archived: false },
    orderBy: { updatedAt: "desc" },
  });

  if (latestChat) {
    redirect(`/chat/${latestChat.id}`);
  }

  const latestAnyChat = await prisma.chat.findFirst({
    where: { userId: appUser.id },
    orderBy: { updatedAt: "desc" },
  });

  if (latestAnyChat) {
    redirect(`/chat/${latestAnyChat.id}`);
  }

  const profile = await getOrCreateProfile(appUser.id);

  const chat = await prisma.chat.create({
    data: {
      userId: appUser.id,
      selectedModel: (profile.defaultModel || defaultModel) as modelID,
    },
  });

  redirect(`/chat/${chat.id}`);
}

import { Header } from "@/components/header";
import { getOrCreateUserFromClerk } from "@/lib/server/auth-user";
import { redirect } from "next/navigation";

export default async function Page() {
  const appUser = await getOrCreateUserFromClerk();

  if (appUser) {
    redirect("/chat");
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-2xl text-center space-y-4">
          <h1 className="text-4xl font-semibold tracking-tight">Context</h1>
          <p className="text-zinc-600 dark:text-zinc-300">
            Persistent AI chat workspace with history, profiles, and streaming responses.
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Sign in to continue.</p>
        </div>
      </main>
    </div>
  );
}

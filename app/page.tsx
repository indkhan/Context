import { Header } from "@/components/header";
import Link from "next/link";

export default function Page() {
  return (
    <div className="min-h-dvh flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-2xl text-center space-y-4">
          <h1 className="text-4xl font-semibold tracking-tight">Context</h1>
          <p className="text-zinc-600 dark:text-zinc-300">
            Persistent AI chat workspace with history, profiles, and streaming responses.
          </p>
          <div className="pt-2">
            <Link
              href="/chat"
              className="inline-flex items-center rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 px-4 py-2 text-sm font-medium hover:opacity-90"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export function ChatWorkspaceShell() {
  return (
    <div className="min-h-dvh bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto flex h-dvh w-full max-w-[1600px] gap-0">
        <aside className="hidden w-80 border-r border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50 md:flex md:flex-col">
          <div className="mb-4 h-9 w-full animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-14 w-full animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800"
              />
            ))}
          </div>
        </aside>

        <main className="flex min-h-0 flex-1 flex-col">
          <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div className="h-6 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>

          <div className="flex-1" />

          <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
            <div className="h-24 w-full animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </main>
      </div>
    </div>
  );
}

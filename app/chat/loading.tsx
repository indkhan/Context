export default function ChatLoading() {
  return (
    <div className="h-dvh w-full flex overflow-hidden">
      <aside className="hidden md:flex w-72 border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex-col">
        <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="h-9 rounded-md bg-zinc-200/80 dark:bg-zinc-800/80 animate-pulse subtle-shimmer" />
        </div>
        <div className="p-3 space-y-2">
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={`sidebar-row-${index}`}
              className="rounded-md border border-zinc-200 dark:border-zinc-800 px-2 py-2"
            >
              <div className="h-4 w-4/5 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse subtle-shimmer" />
              <div className="mt-2 h-3 w-1/3 rounded bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse subtle-shimmer" />
            </div>
          ))}
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-zinc-200 dark:border-zinc-800 flex items-center px-3 sm:px-4">
          <div className="h-4 w-48 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse subtle-shimmer" />
        </header>

        <div className="flex-1" />

        <div className="pb-6 bg-white dark:bg-black w-full max-w-3xl mx-auto px-4">
          <div className="relative w-full pt-4">
            <div className="h-32 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900/80 overflow-hidden">
              <div className="h-full w-full animate-pulse bg-gradient-to-r from-transparent via-white/25 to-transparent dark:via-zinc-700/25" />
            </div>
            <p className="mt-2 text-xs text-zinc-500">Composer ready…</p>
          </div>
        </div>
      </div>
    </div>
  );
}

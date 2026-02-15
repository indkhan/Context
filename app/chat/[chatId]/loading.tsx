export default function ChatThreadLoading() {
  return (
    <>
      <div className="flex-1 p-6 space-y-4 overflow-hidden">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={`message-skeleton-${index}`}
            className="h-16 rounded-xl bg-zinc-100 dark:bg-zinc-900 animate-pulse subtle-shimmer"
          />
        ))}
      </div>
      <div className="pb-6 bg-white dark:bg-black w-full max-w-3xl mx-auto px-4">
        <div className="relative w-full pt-4">
          <div className="h-24 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900/80 animate-pulse subtle-shimmer" />
          <p className="mt-2 text-xs text-zinc-500">Composer ready…</p>
        </div>
      </div>
    </>
  );
}

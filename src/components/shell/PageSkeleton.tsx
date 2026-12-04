/**
 * Shown the moment a panel tab is clicked, while the server prepares the page.
 * No text and no cookies: Next.js can prefetch it ahead of the click, so the tab switches at once.
 */
export function PageSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-6 motion-reduce:animate-none">
      <div className="space-y-3">
        <div className="h-8 w-56 max-w-full rounded-xl bg-border/70" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-border/50" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card space-y-3">
            <div className="h-4 w-1/2 rounded-lg bg-border/70" />
            <div className="h-7 w-1/3 rounded-lg bg-border/50" />
          </div>
        ))}
      </div>
      <div className="card space-y-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="size-9 shrink-0 rounded-full bg-border/60" />
            <div className="h-4 flex-1 rounded-lg bg-border/50" />
            <div className="hidden h-4 w-24 rounded-lg bg-border/40 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

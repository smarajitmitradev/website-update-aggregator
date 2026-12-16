export function CardSkeleton() {
  return <div className="overflow-hidden rounded-2xl border border-line bg-white">
    <div className="skeleton aspect-[1.65]" />
    <div className="space-y-3 p-5"><div className="skeleton h-3 w-1/3" /><div className="skeleton h-6 w-full" /><div className="skeleton h-4 w-4/5" /></div>
  </div>;
}

export function EmptyState({ title = 'Nothing here yet', message = 'Try a different search or check back later.' }) {
  return <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-16 text-center">
    <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-paper text-xl">✦</div>
    <h3 className="font-semibold text-ink">{title}</h3><p className="mt-1 text-sm text-muted">{message}</p>
  </div>;
}

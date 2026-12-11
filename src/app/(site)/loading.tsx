// Mostrado na hora em que a pessoa clica num link, enquanto a próxima página carrega.
export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 text-sm font-semibold text-muted">
        <span className="size-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        Carregando…
      </div>
      <div className="mt-6 h-9 w-2/3 max-w-xl animate-pulse rounded-xl bg-black/[0.06]" />
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl2 bg-black/[0.05]" />
        ))}
      </div>
      <div className="mt-4 h-72 animate-pulse rounded-xl2 bg-black/[0.04]" />
    </div>
  );
}

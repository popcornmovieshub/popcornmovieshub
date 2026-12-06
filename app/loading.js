export default function GlobalLoading() {
  return (
    <div className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-zinc-900">
      <div className="h-full w-1/2 animate-pulse bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 shadow-[0_0_12px_rgba(251,191,36,0.8)]" />
    </div>
  );
}

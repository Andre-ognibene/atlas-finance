export default function LoadingState() {
  return (
    <div className="space-y-4 p-2">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-800" />
      <div className="h-40 animate-pulse rounded-2xl bg-slate-800/60" />
    </div>
  );
}

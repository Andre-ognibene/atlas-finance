import AppShell from "@/components/app-shell";
import LoadingState from "@/components/loading-state";

export default function Loading() {
  return (
    <AppShell>
      <div role="status" aria-label="Carregando sua conversa">
        <LoadingState />
      </div>
    </AppShell>
  );
}

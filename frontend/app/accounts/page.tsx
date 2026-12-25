import { Suspense } from "react";

import AppShell from "@/components/app-shell";
import AccountsPanel from "@/components/accounts/accounts-panel";
import LoadingState from "@/components/loading-state";
import PageHeader from "@/components/page-header";
import { requireAccessToken, serverGet } from "@/lib/server-session";
import type { AccountBalances } from "@/types/finance";

export default function AccountsPage() {
  return (
    <AppShell>
      <PageHeader
        eyebrow="ESTRUTURA FINANCEIRA"
        title="Contas"
        description="Bancos, poupança, dinheiro e carteiras digitais."
      />
      <Suspense fallback={<LoadingState />}>
        <AccountsContent />
      </Suspense>
    </AppShell>
  );
}

async function AccountsContent() {
  const token = await requireAccessToken();

  const data = await serverGet<AccountBalances>(
    "/accounts/balances?include_inactive=true",
    token
  );

  return <AccountsPanel accounts={data.accounts} total={data.total_balance} />;
}

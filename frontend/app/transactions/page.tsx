import { Suspense } from "react";

import { Edit, Export } from "@/components/transactions/tools";
import AppShell from "@/components/app-shell";
import DeleteTransactionButton from "@/components/transactions/delete-transaction-button";
import TransactionForm from "@/components/transactions/transaction-form";
import LoadingState from "@/components/loading-state";
import PageHeader from "@/components/page-header";
import { formatBRL, formatDate, TRANSACTION_TYPE_LABELS } from "@/lib/format";
import { requireAccessToken, serverGet } from "@/lib/server-session";
import type { Account, Category, Transaction } from "@/types/finance";

type SearchParams = Promise<{
  page?: string;
  type?: string;
  account_id?: string;
  category_id?: string;
  date_from?: string;
  date_to?: string;
}>;

export default function TransactionsPage(props: {
  searchParams: SearchParams;
}) {
  return (
    <AppShell>
      <PageHeader
        eyebrow="MOVIMENTAÇÕES"
        title="Transações"
        description="Receitas, despesas e transferências entre suas contas."
      />
      <Suspense fallback={<LoadingState />}>
        <TransactionsContent searchParams={props.searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function TransactionsContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const token = await requireAccessToken();
  const filters = await searchParams;

  const query = new URLSearchParams();
  for (const key of [
    "type",
    "account_id",
    "category_id",
    "date_from",
    "date_to",
  ] as const) {
    const value = filters[key];
    if (key === "category_id" && value === "none")
      query.set("uncategorized", "true");
    else if (value) query.set(key, value);
  }
  const page = Math.min(
    1000000,
    Math.max(1, parseInt(filters.page ?? "1", 10) || 1),
  );
  const href = (n: number) =>
    "/transactions?" +
    new URLSearchParams({
      ...Object.fromEntries(query),
      ...(filters.category_id === "none" ? { category_id: "none" } : {}),
      page: String(n),
    }) +
    "#historico";
  const invalid = !!(
    filters.date_from &&
    filters.date_to &&
    filters.date_from > filters.date_to
  );
  query.set("limit", "21");
  query.set("offset", String((page - 1) * 20));

  const [accounts, categories, transactions] = await Promise.all([
    serverGet<Account[]>("/accounts", token),
    serverGet<Category[]>("/categories?include_inactive=true", token),
    invalid
      ? []
      : serverGet<Transaction[]>(`/transactions?${query.toString()}`, token),
  ]);

  return (
    <div className="space-y-8">
      <TransactionForm
        accounts={accounts}
        categories={categories.filter((c) => c.is_active)}
      />

      <form className="grid gap-3 rounded-2xl border border-slate-800 bg-[#111827] p-6 md:grid-cols-3 xl:grid-cols-6">
        <h2 className="text-lg font-semibold md:col-span-full">Filtros</h2>

        <select
          name="type"
          defaultValue={filters.type ?? ""}
          className={selectClass}
          aria-label="Tipo"
        >
          <option value="">Todos os tipos</option>
          <option value="income">Receitas</option>
          <option value="expense">Despesas</option>
          <option value="transfer">Transferências</option>
        </select>

        <select
          name="account_id"
          defaultValue={filters.account_id ?? ""}
          className={selectClass}
          aria-label="Conta"
        >
          <option value="">Todas as contas</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        <select
          name="category_id"
          defaultValue={filters.category_id ?? ""}
          className={selectClass}
          aria-label="Categoria"
        >
          <option value="">Todas as categorias</option>
          <option value="none">Sem categoria</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          name="date_from"
          defaultValue={filters.date_from ?? ""}
          className={selectClass}
          aria-label="De"
        />
        <input
          type="date"
          name="date_to"
          defaultValue={filters.date_to ?? ""}
          className={selectClass}
          aria-label="Até"
        />

        <div className="flex gap-2 xl:col-span-full">
          <button
            type="submit"
            className="flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Filtrar
          </button>
          <a
            href="/transactions"
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-slate-300 hover:bg-slate-800"
          >
            Limpar
          </a>
        </div>
      </form>

      <section
        id="historico"
        className="rounded-2xl border border-slate-800 bg-[#111827] p-6"
      >
        <div className="flex flex-wrap items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Histórico</h2>
          {!!transactions.length && <Export rows={transactions.slice(0, 20)} />}
        </div>
        {filters.type === "expense" && (
          <p className="mb-4 text-sm text-slate-400">
            Despesas ·{" "}
            {filters.category_id === "none"
              ? "Sem categoria"
              : (categories.find((c) => c.id === filters.category_id)?.name ??
                "Todas as categorias")}{" "}
            {filters.date_from && " · desde " + formatDate(filters.date_from)}{" "}
            {filters.date_to && " até " + formatDate(filters.date_to)}
          </p>
        )}
        {invalid && (
          <p role="alert">A data inicial deve ser anterior ou igual à final.</p>
        )}

        {!invalid && transactions.length === 0 && (
          <p className="py-10 text-center text-slate-500">
            Nenhuma transação encontrada.
          </p>
        )}

        {transactions.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[710px] text-sm">
              <thead className="text-left text-slate-400">
                <tr>
                  <th className="pb-3 font-medium">Data</th>
                  <th className="pb-3 font-medium">Descrição</th>
                  <th className="pb-3 font-medium">Conta</th>
                  <th className="pb-3 font-medium">Categoria</th>
                  <th className="pb-3 text-right font-medium">Valor</th>
                  <th className="pb-3" />
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 20).map((tx) => (
                  <tr key={tx.id} className="border-t border-slate-800">
                    <td className="py-3 whitespace-nowrap">
                      {formatDate(tx.occurred_on)}
                    </td>
                    <td className="py-3">
                      <p>
                        {tx.description || TRANSACTION_TYPE_LABELS[tx.type]}
                      </p>
                      <p className="text-xs text-slate-500">
                        {TRANSACTION_TYPE_LABELS[tx.type]}
                      </p>
                    </td>
                    <td className="py-3">
                      {tx.type === "transfer"
                        ? `${tx.account_name} → ${tx.destination_account_name}`
                        : tx.account_name}
                    </td>
                    <td className="py-3 text-slate-400">
                      {tx.category_name ?? "—"}
                    </td>
                    <td
                      className={`py-3 text-right font-semibold whitespace-nowrap ${
                        tx.type === "income"
                          ? "text-emerald-400"
                          : tx.type === "expense"
                            ? "text-red-400"
                            : "text-slate-300"
                      }`}
                    >
                      {tx.type === "expense"
                        ? "−"
                        : tx.type === "income"
                          ? "+"
                          : ""}
                      {formatBRL(tx.amount)}
                    </td>
                    <td className="py-3 text-right">
                      <Edit
                        tx={tx}
                        accounts={accounts}
                        categories={categories.filter((c) => c.is_active)}
                      />
                      <DeleteTransactionButton id={tx.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(page > 1 || transactions.length > 20) && (
          <nav className="mt-5 flex items-center gap-5 text-sm">
            {page > 1 && (
              <a className="text-emerald-300" href={href(page - 1)}>
                Anterior
              </a>
            )}{" "}
            Página {page}
            {transactions.length > 20 && (
              <a className="text-emerald-300" href={href(page + 1)}>
                Próxima
              </a>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}

const selectClass =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-white outline-none focus:border-emerald-500";

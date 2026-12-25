import { Charts } from "@/components/financial-charts";
import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Circle,
  Scale,
  Wallet,
} from "lucide-react";

import AppShell from "@/components/app-shell";
import LoadingState from "@/components/loading-state";
import PageHeader from "@/components/page-header";
import { formatBRL, formatDate, TRANSACTION_TYPE_LABELS } from "@/lib/format";
import { requireAccessToken, serverGet } from "@/lib/server-session";
import type { Account, Category, DashboardSummary } from "@/types/finance";

type SearchParams = Promise<{ date_from?: string; date_to?: string }>;

export default function DashboardPage(props: { searchParams: SearchParams }) {
  return (
    <AppShell>
      <Suspense fallback={<LoadingState />}>
        <DashboardContent searchParams={props.searchParams} />
      </Suspense>
    </AppShell>
  );
}

type Step = {
  done: boolean;
  title: string;
  text: string;
  href: string;
  cta: string;
};

function OnboardingChecklist({ steps }: { steps: Step[] }) {
  const completed = steps.filter((s) => s.done).length;

  return (
    <section className="mb-8 rounded-2xl border border-emerald-500/30 bg-[#111827] p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Primeiros passos</h2>
        <span className="text-sm text-slate-400">
          {completed} de {steps.length} concluídos
        </span>
      </div>

      <ol className="space-y-4">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="flex flex-wrap items-start gap-3 rounded-xl border border-slate-800 p-4"
          >
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                step.done
                  ? "bg-emerald-500 text-slate-950"
                  : "border border-slate-600 text-slate-400"
              }`}
            >
              {step.done ? (
                <Check size={16} />
              ) : (
                <span className="text-xs">{index + 1}</span>
              )}
            </span>

            <div className="min-w-36 flex-1">
              <p
                className={`font-medium ${step.done ? "text-slate-400 line-through" : ""}`}
              >
                {step.title}
              </p>
              <p className="mt-1 text-sm text-slate-500">{step.text}</p>
            </div>

            {!step.done && (
              <Link
                href={step.href}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                {step.cta}
                <ArrowRight size={16} />
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const token = await requireAccessToken();
  const params = await searchParams;

  if (params.date_from && params.date_to && params.date_from > params.date_to) {
    return (
      <p role="alert">
        Período inválido.{" "}
        <Link href="/dashboard" className="text-emerald-300">
          Voltar ao mês atual
        </Link>
      </p>
    );
  }
  const query = new URLSearchParams();
  if (params.date_from) query.set("date_from", params.date_from);
  if (params.date_to) query.set("date_to", params.date_to);
  const suffix = query.toString() ? `?${query.toString()}` : "";

  const [data, accounts, categories] = await Promise.all([
    serverGet<DashboardSummary>(`/dashboard/summary${suffix}`, token),
    serverGet<Account[]>("/accounts", token),
    serverGet<Category[]>("/categories", token),
  ]);

  const hasAccounts = accounts.length > 0;
  const hasCategories = categories.length > 0;
  const hasTransactions = data.recent_transactions.length > 0;

  const steps: Step[] = [
    {
      done: hasAccounts,
      title: "Cadastre sua primeira conta",
      text: "Banco, poupança, dinheiro em espécie ou carteira digital, com o saldo que você tem hoje.",
      href: "/accounts",
      cta: "Criar conta",
    },
    {
      done: hasCategories,
      title: "Crie suas categorias",
      text: "Grupos como Mercado, Transporte ou Salário, para ver para onde o dinheiro vai.",
      href: "/categories",
      cta: "Criar categorias",
    },
    {
      done: hasTransactions,
      title: "Registre uma movimentação",
      text: "Uma receita, uma despesa ou uma transferência entre suas contas.",
      href: "/transactions",
      cta: "Registrar",
    },
  ];

  const showOnboarding = steps.some((s) => !s.done);

  const series = data.monthly.map((row) => {
    const [year, month] = row.month.split("-").map(Number);
    const lastDay = new Date(Date.UTC(year, month, 0))
      .toISOString()
      .slice(0, 10);
    const start = row.month + "-01";
    return {
      ...row,
      date_from: start < data.period.date_from ? data.period.date_from : start,
      date_to: lastDay > data.period.date_to ? data.period.date_to : lastDay,
    };
  });
  const net = Number(data.net_total);
  const cards = [
    {
      title: "Saldo atual",
      value: data.total_balance,
      icon: Wallet,
      color: "text-emerald-400",
    },
    {
      title: "Receitas do período",
      value: data.income_total,
      icon: ArrowUpRight,
      color: "text-emerald-400",
    },
    {
      title: "Despesas do período",
      value: data.expense_total,
      icon: ArrowDownRight,
      color: "text-red-400",
    },
    {
      title: "Resultado do período",
      value: data.net_total,
      icon: Scale,
      color: net >= 0 ? "text-emerald-400" : "text-red-400",
    },
  ];

  return (
    <>
      <PageHeader
        action={
          <Link
            className="rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-slate-950"
            href={hasAccounts ? "/transactions" : "/accounts"}
          >
            {hasAccounts ? "+ Nova transação" : "+ Nova conta"}
          </Link>
        }
        eyebrow="VISÃO GERAL"
        title="Dashboard"
        description={`Período: ${formatDate(data.period.date_from)} a ${formatDate(data.period.date_to)}`}
      />

      {showOnboarding && <OnboardingChecklist steps={steps} />}

      <form className="mb-8 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-800 bg-[#111827] p-4">
        <label className="space-y-1 text-sm text-slate-400">
          De
          <input
            type="date"
            name="date_from"
            defaultValue={data.period.date_from}
            className="block rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
        </label>
        <label className="space-y-1 text-sm text-slate-400">
          Até
          <input
            type="date"
            name="date_to"
            defaultValue={data.period.date_to}
            className="block rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
        </label>
        <button
          type="submit"
          className="rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Aplicar
        </button>
        <Link
          href="/dashboard"
          className="px-2 py-2 text-sm text-slate-400 hover:text-white"
        >
          Mês atual
        </Link>
        <Link
          className="text-sm text-emerald-300 ml-auto"
          href={"/reports?month=" + data.period.date_to.slice(0, 7)}
        >
          Relatório do mês final →
        </Link>
      </form>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.title}
            className={`rounded-2xl border p-5 ${card.icon === Wallet ? "border-emerald-600/40 bg-linear-to-br from-emerald-900 to-[#111827]" : "border-slate-800 bg-[#111827]"}`}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-400">{card.title}</p>
              <card.icon className={card.color} size={22} />
            </div>
            <p className="mt-5 text-xl font-bold tabular-nums tracking-tight break-all">
              {formatBRL(card.value)}
            </p>
          </div>
        ))}
      </div>

      <Charts
        categories={data.expenses_by_category}
        period={data.period}
        series={series}
      />
      <section className="mt-8 rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Últimas transações · todos os períodos
          </h2>
          <Link
            href="/transactions"
            className="text-sm text-emerald-400 hover:underline"
          >
            Ver todas
          </Link>
        </div>

        {!hasTransactions && (
          <div className="py-16 text-center text-slate-500">
            <Circle className="mx-auto mb-4" size={40} />
            <p>Nenhuma transação registrada ainda.</p>
            <Link
              href="/transactions"
              className="mt-4 inline-flex items-center gap-1 rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              Registrar a primeira movimentação
              <ArrowRight size={16} />
            </Link>
          </div>
        )}

        <ul className="divide-y divide-slate-800">
          {data.recent_transactions.map((tx) => (
            <li key={tx.id} className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium">
                  {tx.description || TRANSACTION_TYPE_LABELS[tx.type]}
                </p>
                <p className="text-xs text-slate-500">
                  {formatDate(tx.occurred_on)} · {tx.account_name}
                  {tx.type === "transfer" && tx.destination_account_name
                    ? ` → ${tx.destination_account_name}`
                    : ""}
                  {tx.category_name ? ` · ${tx.category_name}` : ""}
                </p>
              </div>
              <p
                className={
                  tx.type === "income"
                    ? "font-semibold text-emerald-400"
                    : tx.type === "expense"
                      ? "font-semibold text-red-400"
                      : "font-semibold text-slate-300"
                }
              >
                {tx.type === "expense" ? "−" : tx.type === "income" ? "+" : ""}
                {formatBRL(tx.amount)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

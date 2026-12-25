"use client";
import { useState } from "react";
import {
  ArrowUpRight,
  Download,
  Printer,
  Sparkles,
  CalendarDays,
} from "lucide-react";
import {
  Charts,
  detail,
  type Period,
  type Point,
} from "@/components/financial-charts";
import { formatBRL, formatDate } from "@/lib/format";
import type { DashboardSummary } from "@/types/finance";

export type ReportData = Pick<
  DashboardSummary,
  | "period"
  | "income_total"
  | "expense_total"
  | "net_total"
  | "expenses_by_category"
> & {
  count: number;
  series: Point[];
  insights: (Period & { title: string; text: string; category: string })[];
};

function download(data: ReportData) {
  const { date_from, date_to } = data.period;
  const amount = (v: string) => v.replace(".", ",");
  const rows = [
    ["Atlas Finance", formatDate(date_from), formatDate(date_to)],
    ["Receitas", "Despesas", "Resultado", "Nº de despesas"],
    [
      amount(data.income_total),
      amount(data.expense_total),
      amount(data.net_total),
      String(data.count),
    ],
    [],
    ["Início", "Fim", "Receitas", "Despesas"],
    ...data.series.map((p) => [
      formatDate(p.date_from),
      formatDate(p.date_to),
      amount(p.income),
      amount(p.expense),
    ]),
    [],
    ["Categoria", "Despesas"],
    ...data.expenses_by_category.map((c) => [
      c.category_name.replace(/^\s*[=+@-]/, "'$&"),
      amount(c.total),
    ]),
  ];
  const csv = rows
    .map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(";"))
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "atlas-" + date_from + "_" + date_to + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

export default function Report({
  data,
  month,
  months,
  current,
}: {
  data: ReportData;
  month: string;
  months: string;
  current: string;
}) {
  const period = data.period;
  return (
    <div className="reports">
      <header className="report-head">
        <div>
          <p className="text-xs tracking-widest font-bold text-emerald-300">
            ATLAS FINANCE
          </p>
          <h1>{months === "1" ? "Relatório mensal" : "Relatório de gastos"}</h1>
          <p>
            {formatDate(period.date_from)} a {formatDate(period.date_to)} ·
            Todas as contas
          </p>
        </div>
        <div className="report-actions">
          <button onClick={() => download(data)}>
            <Download size={16} />
            CSV
          </button>
          <button onClick={() => window.print()}>
            <Printer size={16} />
            Imprimir / PDF
          </button>
        </div>
      </header>
      <form className="period-picker">
        <label>
          <CalendarDays size={18} />
          Mês final
          <input
            type="month"
            required
            name="month"
            defaultValue={month}
            max={current}
          />
        </label>
        <button name="months" value={months}>
          Aplicar
        </button>
        <div>
          {["1", "3", "6", "12"].map((n) => (
            <button key={n} name="months" value={n} aria-pressed={months === n}>
              {n === "1" ? "1 mês" : n + " meses"}
            </button>
          ))}
        </div>
      </form>
      <div className="report-totals">
        <a href={detail(period)}>
          Despesas <ArrowUpRight size={17} />
          <strong>{formatBRL(data.expense_total)}</strong>
          <small>
            {data.count} {data.count === 1 ? "lançamento" : "lançamentos"}
          </small>
        </a>
        <a href={detail(period, "all", "income")}>
          Receitas <ArrowUpRight size={17} />
          <strong>{formatBRL(data.income_total)}</strong>
          <small>Ver entradas</small>
        </a>
        <div>
          Resultado
          <strong
            className={
              +data.net_total < 0 ? "text-rose-300" : "text-emerald-300"
            }
          >
            {formatBRL(data.net_total)}
          </strong>
          <small>Receitas menos despesas</small>
        </div>
      </div>
      <Charts
        categories={data.expenses_by_category}
        series={data.series}
        period={period}
        weekly={months === "1"}
      />
      <section className="panel advisor">
        <h2>
          <Sparkles size={20} />
          Assistente Atlas
        </h2>
        <p>
          Com base nos lançamentos de todas as suas contas. Transferências
          internas ficam de fora.
        </p>
        {!data.count && (
          <p>
            Sem gastos registrados neste período. Selecione outro intervalo ou
            registre uma despesa.
          </p>
        )}
        {data.insights.map((i) => (
          <a key={i.title} href={detail(i, i.category)}>
            <div>
              <b>{i.title}</b>
              <p>{i.text}</p>
            </div>
            <ArrowUpRight size={19} />
          </a>
        ))}
        <small>
          Análise automática por regras locais. A tendência compara o último mês
          completo com os três anteriores quando os quatro têm despesas
          registradas.
        </small>
        <a className="print:hidden" href={`/atlas?month=${month}`}>
          Conversar com o Atlas <ArrowUpRight size={18} />
        </a>
      </section>
      {data.count > 0 && <Simulator data={data} />}
    </div>
  );
}

function Simulator({ data }: { data: ReportData }) {
  const [index, choose] = useState(0);
  const [pct, change] = useState(5);
  const item = data.expenses_by_category[index];
  const cents = (amount: string) =>
    BigInt(
      amount.replace(".", "").padEnd(amount.split(".")[0].length + 2, "0"),
    );
  const savings = (cents(item.total) * BigInt(pct) + BigInt(50)) / BigInt(100);
  const money = (amount: bigint) => formatBRL(Number(amount) / 100);
  return (
    <section className="panel simulation">
      <h2>Simule uma economia</h2>
      <p>
        Veja como uma redução nos gastos mudaria o resultado do período, sem
        alterar os lançamentos.
      </p>
      <div>
        <label>
          Categoria
          <select
            value={index}
            onChange={(e) => choose(Number(e.target.value))}
          >
            {data.expenses_by_category.map((c, i) => (
              <option key={i} value={i}>
                {c.category_name} · {formatBRL(c.total)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reduzir em {pct}%
          <input
            aria-label="Redução em porcentagem"
            type="range"
            min="0"
            max="50"
            value={pct}
            onChange={(e) => change(Number(e.target.value))}
          />
        </label>
        <output aria-live="polite">
          Economia estimada<strong>{money(savings)}</strong>
        </output>
        <output>
          Resultado simulado
          <strong>{money(cents(data.net_total) + savings)}</strong>
        </output>
      </div>
      <a
        className="details"
        href={detail(data.period, item.category_id ?? "none")}
      >
        Revisar gastos desta categoria <ArrowUpRight size={16} />
      </a>
    </section>
  );
}

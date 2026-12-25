"use client";
import { useState } from "react";
import {
  ChartColumn,
  ChartLine,
  ChartPie,
  Table2,
  ChevronRight,
} from "lucide-react";
import { formatBRL, formatDate } from "@/lib/format";
import type { DashboardSummary } from "@/types/finance";

export type Period = DashboardSummary["period"];
export type Point = Period & { expense: string; income: string };
type Categories = DashboardSummary["expenses_by_category"];
export function detail(period: Period, category = "all", type = "expense") {
  const q = new URLSearchParams({
    type,
    date_from: period.date_from,
    date_to: period.date_to,
  });
  if (category !== "all") q.set("category_id", category);
  return "/transactions?" + q + "#historico";
}
const palette = [
  "#39dfad",
  "#83a3ff",
  "#ffc177",
  "#c394ff",
  "#fa8697",
  "#47c4e2",
  "#a4d775",
];
const modes = {
  Barras: ChartColumn,
  Linhas: ChartLine,
  Tabela: Table2,
  Rosca: ChartPie,
};
type Mode = keyof typeof modes;
function Toggle({
  choices,
  active,
  set,
}: {
  choices: Mode[];
  active: Mode;
  set: (v: Mode) => void;
}) {
  return (
    <div className="switch-chart">
      {choices.map((name) => {
        const Icon = modes[name];
        return (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={active === name}
            onClick={() => set(name)}
          >
            <Icon size={17} />
          </button>
        );
      })}
    </div>
  );
}
function label(p: Period, weekly: boolean) {
  if (weekly)
    return (
      formatDate(p.date_from).slice(0, 5) +
      "–" +
      formatDate(p.date_to).slice(0, 5)
    );
  return new Date(p.date_from + "T12:00:00")
    .toLocaleDateString("pt-BR", { month: "short", year: "2-digit" })
    .replace(". de ", "/");
}
const kinds = ["income", "expense"] as const;
const names = { income: "Receitas", expense: "Despesas" };
export function Charts({
  period,
  series,
  categories,
  weekly = false,
}: {
  period: Period;
  series: Point[];
  categories: Categories;
  weekly?: boolean;
}) {
  const [view, setView] = useState<Mode>("Barras");
  const [split, setSplit] = useState<Mode>("Rosca");
  const peak = series.reduce((n, p) => Math.max(n, +p.income, +p.expense), 0);
  const total = categories.reduce((n, c) => n + Number(c.total), 0);
  const shares = categories.map((c) => (100 * Number(c.total)) / total);
  const offsets = shares.reduce<number[]>(
    (a, v, i) => {
      a.push(a[i] + v);
      return a;
    },
    [0],
  );
  const count = series.length;
  return (
    <div className="atlas-charts">
      <section className="panel flow-chart">
        <header>
          <h2>{weekly ? "Evolução semanal" : "Evolução mensal"}</h2>
          <Toggle
            choices={["Barras", "Linhas", "Tabela"]}
            active={view}
            set={setView}
          />
        </header>
        {peak === 0 ? (
          <p className="empty">Nenhuma receita ou despesa no período.</p>
        ) : (
          <>
            <div className="chart-key">
              <span>Receitas</span>
              <span>Despesas</span>
            </div>
            {view !== "Tabela" && (
              <div className="overflow-x-auto">
                <div style={{ minWidth: count * (weekly ? 85 : 65) }}>
                  <div className="flow-plot">
                    {view === "Linhas" && (
                      <svg
                        width="100%"
                        height="100%"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        {kinds.map((k) => (
                          <polyline
                            key={k}
                            className={k}
                            points={series
                              .map((p, i) =>
                                [
                                  ((i + 0.5) * 100) / count,
                                  100 - (Number(p[k]) / peak) * 100,
                                ].join(","),
                              )
                              .join(" ")}
                            fill="none"
                            strokeWidth="3"
                            vectorEffect="non-scaling-stroke"
                          />
                        ))}
                      </svg>
                    )}
                    {series.map((p) => (
                      <div className="flow-column" key={p.date_from}>
                        {kinds.map((k) => {
                          const value = formatBRL(p[k]),
                            caption =
                              names[k] +
                              " · " +
                              label(p, weekly) +
                              " · " +
                              value;
                          const height = (Number(p[k]) * 100) / peak + "%";
                          return (
                            <a
                              key={k}
                              href={detail(p, "all", k)}
                              aria-label={caption}
                              title={caption}
                              className={
                                k + (view === "Linhas" ? " dot" : " bar")
                              }
                              style={
                                view === "Linhas"
                                  ? { bottom: height }
                                  : { height }
                              }
                            >
                              <span>{value}</span>
                            </a>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                  <div className="flow-axis">
                    {series.map((p) => (
                      <a key={p.date_from} href={detail(p)}>
                        {label(p, weekly)}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className={view === "Tabela" ? "overflow-auto" : "print-only"}>
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th>Período</th>
                    <th>Receitas</th>
                    <th>Despesas</th>
                  </tr>
                </thead>
                <tbody>
                  {series.map((p) => (
                    <tr key={p.date_from}>
                      <td>{label(p, weekly)}</td>
                      {kinds.map((k) => (
                        <td key={k}>
                          <a href={detail(p, "all", k)}>{formatBRL(p[k])}</a>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <a className="details" href={detail(period)}>
              Ver todos os gastos <ChevronRight size={16} />
            </a>
          </>
        )}
      </section>
      <section className="panel">
        <header>
          <h2>Despesas por categoria</h2>
          <Toggle choices={["Rosca", "Barras"]} active={split} set={setSplit} />
        </header>
        {!categories.length ? (
          <p className="empty">Nenhuma despesa no período.</p>
        ) : (
          <>
            {split === "Rosca" && (
              <div className="atlas-ring">
                <svg viewBox="0 0 120 120">
                  {categories.map((c, i) => (
                    <a
                      key={c.category_id ?? "none"}
                      href={detail(period, c.category_id ?? "none")}
                      aria-label={"Detalhes de " + c.category_name}
                    >
                      <circle
                        cx="60"
                        cy="60"
                        r="50"
                        pathLength="100"
                        strokeWidth="15"
                        fill="none"
                        stroke={palette[i % palette.length]}
                        strokeDasharray={shares[i] + " " + (100 - shares[i])}
                        strokeDashoffset={-offsets[i]}
                        transform="rotate(-90 60 60)"
                      >
                        <title>
                          {c.category_name} · {formatBRL(c.total)}
                        </title>
                      </circle>
                    </a>
                  ))}
                </svg>
                <strong>
                  {categories.length}
                  <small>
                    {categories.length === 1 ? "categoria" : "categorias"}
                  </small>
                </strong>
              </div>
            )}
            {categories.map((c, i) => (
              <a
                key={c.category_id ?? "none"}
                className="category-row"
                href={detail(period, c.category_id ?? "none")}
              >
                <i style={{ background: palette[i % palette.length] }} />
                <b>{c.category_name}</b>
                <span>
                  {shares[i].toLocaleString("pt-BR", {
                    maximumFractionDigits: 1,
                  })}
                  %
                </span>
                {formatBRL(c.total)}
                <ChevronRight size={14} />
                {split === "Barras" && (
                  <div>
                    <div
                      style={{
                        background: palette[i % palette.length],
                        width: shares[i] + "%",
                      }}
                    />
                  </div>
                )}
              </a>
            ))}
          </>
        )}
      </section>
    </div>
  );
}

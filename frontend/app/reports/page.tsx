import AppShell from "@/components/app-shell";
import { requireAccessToken, serverGet } from "@/lib/server-session";
import Report, { type ReportData } from "./report";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; months?: string }>;
}) {
  const params = await searchParams;
  const token = await requireAccessToken();
  const current = new Date().toISOString().slice(0, 7);
  const month = params.month || current;
  const months = params.months || "1";
  if (
    typeof month !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
    month < "0002-01" ||
    month > current ||
    !["1", "3", "6", "12"].includes(months)
  )
    return (
      <AppShell>
        <a href="/reports" className="text-emerald-300">
          Período inválido. Voltar ao mês atual
        </a>
      </AppShell>
    );
  const data = await serverGet<ReportData>(
    "/dashboard/report?" + new URLSearchParams({ month, months }),
    token,
  );
  return (
    <AppShell>
      <Report
        key={month + months}
        data={data}
        month={month}
        months={months}
        current={current}
      />
    </AppShell>
  );
}

"use client";

import Brand from "@/components/brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  LayoutDashboard,
  ChartPie,
  Sparkles,
  LogOut,
  Tags,
  Landmark,
} from "lucide-react";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/reports", label: "Relatórios", icon: ChartPie },
  { href: "/atlas", label: "Atlas", icon: Sparkles },
  { href: "/accounts", label: "Contas", icon: Landmark },
  { href: "/categories", label: "Categorias", icon: Tags },
  { href: "/transactions", label: "Transações", icon: ArrowLeftRight },
];

export default function SidebarNav() {
  const pathname = usePathname();

  return (
    <aside className="flex flex-col justify-between border-r border-slate-800 bg-[#111827] p-4 md:sticky md:top-0 md:w-60 md:h-screen relative">
      <div>
        <div className="mb-4 md:mb-10">
          <Brand />
        </div>
        <nav className="grid grid-cols-3 gap-1 min-[460px]:grid-cols-6 md:grid-cols-1">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;

            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col md:flex-row items-center gap-1 md:gap-3 rounded-xl py-2 md:py-3 md:px-3 text-[10px] md:text-base transition ${
                  active
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon size={20} />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      <form
        className="absolute right-3 top-2 md:static"
        action="/api/auth/logout"
        method="POST"
      >
        <button className="flex w-full items-center gap-3 rounded-xl p-3 text-slate-400 hover:bg-slate-800 hover:text-white">
          <LogOut size={20} />
          Sair
        </button>
      </form>
    </aside>
  );
}

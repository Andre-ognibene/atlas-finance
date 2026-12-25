import type { ReactNode } from "react";

import SidebarNav from "@/components/sidebar-nav";

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0B1120] text-white md:flex">
      <SidebarNav />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-9">{children}</main>
    </div>
  );
}

import type { ReactNode } from "react";

export default function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="mb-2 text-sm text-emerald-400">{eyebrow}</p>
        <h1 className="text-3xl font-bold">{title}</h1>
        {description && <p className="mt-2 text-slate-400">{description}</p>}
      </div>
      {action}
    </header>
  );
}

import { Suspense } from "react";

import AppShell from "@/components/app-shell";
import CategoriesPanel from "@/components/categories/categories-panel";
import LoadingState from "@/components/loading-state";
import PageHeader from "@/components/page-header";
import { requireAccessToken, serverGet } from "@/lib/server-session";
import type { Category } from "@/types/finance";

export default function CategoriesPage() {
  return (
    <AppShell>
      <PageHeader
        eyebrow="ORGANIZAÇÃO"
        title="Categorias"
        description="Agrupe receitas e despesas para acompanhar onde o dinheiro entra e sai."
      />
      <Suspense fallback={<LoadingState />}>
        <CategoriesContent />
      </Suspense>
    </AppShell>
  );
}

async function CategoriesContent() {
  const token = await requireAccessToken();

  const categories = await serverGet<Category[]>(
    "/categories?include_inactive=true",
    token,
  );

  return <CategoriesPanel categories={categories} />;
}

"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, X } from "lucide-react";

import { apiRequest } from "@/lib/client-api";
import type { Category, CategoryKind } from "@/types/finance";

const inputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-white outline-none focus:border-emerald-500";

const KIND_LABELS: Record<CategoryKind, string> = {
  income: "Receitas",
  expense: "Despesas",
};

export default function CategoriesPanel({
  categories,
}: {
  categories: Category[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [kind, setKind] = useState<CategoryKind>("expense");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  function run(action: () => Promise<void>) {
    setError("");
    startTransition(async () => {
      try {
        await action();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro inesperado.");
      }
    });
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    run(async () => {
      await apiRequest("POST", "/categories", { name, kind });
      setName("");
    });
  }

  function saveEdit(id: string) {
    run(async () => {
      await apiRequest("PATCH", `/categories/${id}`, { name: editName });
      setEditingId(null);
    });
  }

  function setActive(id: string, isActive: boolean) {
    if (
      !isActive &&
      !window.confirm(
        "Desativar esta categoria? Transações antigas são mantidas.",
      )
    ) {
      return;
    }
    run(() =>
      apiRequest("PATCH", `/categories/${id}`, { is_active: isActive }),
    );
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-6 md:grid-cols-4"
      >
        <h2 className="text-lg font-semibold md:col-span-4">Nova categoria</h2>

        <input
          required
          maxLength={60}
          placeholder="Nome (ex.: Mercado)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          aria-label="Nome da categoria"
        />

        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as CategoryKind)}
          className={inputClass}
          aria-label="Tipo da categoria"
        >
          <option value="expense">Despesa</option>
          <option value="income">Receita</option>
        </select>

        <button
          type="submit"
          disabled={isPending}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 md:col-span-2"
        >
          <Plus size={18} />
          Adicionar
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {(["income", "expense"] as CategoryKind[]).map((group) => {
          const items = categories.filter((c) => c.kind === group);

          return (
            <section key={group} className="space-y-3">
              <h2 className="text-lg font-semibold">{KIND_LABELS[group]}</h2>

              {items.length === 0 && (
                <p className="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-slate-500">
                  Nenhuma categoria.
                </p>
              )}

              {items.map((category) =>
                editingId === category.id ? (
                  <div
                    key={category.id}
                    className="flex gap-2 rounded-2xl border border-emerald-500/40 bg-[#111827] p-3"
                  >
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={inputClass}
                      aria-label="Novo nome"
                    />
                    <button
                      onClick={() => saveEdit(category.id)}
                      disabled={isPending || !editName.trim()}
                      className="rounded-xl bg-emerald-500 px-4 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      Salvar
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="rounded-xl border border-slate-700 px-3 text-slate-300 hover:bg-slate-800"
                      aria-label="Cancelar edição"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <div
                    key={category.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#111827] p-4"
                  >
                    <p className="font-medium">
                      {category.name}
                      {!category.is_active && " (inativa)"}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingId(category.id);
                          setEditName(category.name);
                        }}
                        disabled={isPending}
                        aria-label={`Renomear ${category.name}`}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() =>
                          setActive(category.id, !category.is_active)
                        }
                        disabled={isPending}
                        aria-label={`${category.is_active ? "Desativar" : "Reativar"} ${category.name}`}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                      >
                        {category.is_active ? <Trash2 size={16} /> : "Reativar"}
                      </button>
                    </div>
                  </div>
                ),
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

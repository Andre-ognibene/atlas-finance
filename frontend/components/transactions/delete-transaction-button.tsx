"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import { apiRequest } from "@/lib/client-api";

export default function DeleteTransactionButton({ id }: { id: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    if (!window.confirm("Excluir esta transação? O saldo das contas será recalculado.")) {
      return;
    }

    startTransition(async () => {
      try {
        await apiRequest("DELETE", `/transactions/${id}`);
        router.refresh();
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Erro inesperado.");
      }
    });
  }

  return (
    <>
      <button
        onClick={handleDelete}
        disabled={isPending}
        aria-label="Excluir transação"
        className="rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-red-400 disabled:opacity-50"
      >
        <Trash2 size={16} />
      </button>
    </>
  );
}

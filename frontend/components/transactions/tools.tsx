"use client";
import { useRef, useState } from "react";
import { Download, Pencil, X } from "lucide-react";
import type { Account, Category, Transaction } from "@/types/finance";
import { formatDate, TRANSACTION_TYPE_LABELS } from "@/lib/format";
import TransactionForm from "./transaction-form";

export function Edit({
  tx,
  accounts,
  categories,
}: {
  tx: Transaction;
  accounts: Account[];
  categories: Category[];
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const inactive =
    ![tx.account_id, tx.destination_account_id].every(
      (id) => !id || accounts.some((a) => a.id === id),
    ) ||
    (tx.category_id && !categories.some((c) => c.id === tx.category_id));
  return (
    <>
      <button
        aria-label="Editar transação"
        className="p-2 text-slate-400 hover:text-emerald-300"
        onClick={() => {
          setOpen(true);
          modal.current?.showModal();
        }}
      >
        <Pencil size={16} />
      </button>
      <dialog
        className="m-auto w-[min(94vw,980px)] rounded-2xl bg-[#111827] text-left text-white backdrop:bg-black/70"
        ref={modal}
        onClose={() => setOpen(false)}
        aria-label="Editar transação"
      >
        <button
          className="absolute top-4 right-4 p-2"
          aria-label="Fechar"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        {open &&
          (inactive ? (
            <p className="p-12">
              Reative a conta ou categoria deste lançamento para editá-lo.
            </p>
          ) : (
            <TransactionForm
              accounts={accounts}
              categories={categories}
              transaction={tx}
              onSaved={() => modal.current?.close()}
            />
          ))}
      </dialog>
    </>
  );
}

export function Export({ rows }: { rows: Transaction[] }) {
  function download() {
    const quote = (s: string) =>
      '"' + s.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"';
    const csv = [
      "Data;Tipo;Descrição;Conta;Destino;Categoria;Valor (R$)",
      ...rows.map((t) =>
        [
          formatDate(t.occurred_on),
          TRANSACTION_TYPE_LABELS[t.type],
          t.description ?? "",
          t.account_name,
          t.destination_account_name ?? "",
          t.category_name ?? "",
          t.amount.replace(".", ","),
        ]
          .map(quote)
          .join(";"),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "atlas-transacoes.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  return (
    <button
      onClick={download}
      className="flex items-center gap-2 text-sm text-emerald-300"
    >
      <Download size={16} />
      Exportar página (CSV)
    </button>
  );
}

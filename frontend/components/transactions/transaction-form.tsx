"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { apiRequest } from "@/lib/client-api";
import {
  parseAmountInput,
  todayIso,
  TRANSACTION_TYPE_LABELS,
} from "@/lib/format";
import type {
  Account,
  Category,
  Transaction,
  TransactionType,
} from "@/types/finance";

const inputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-white outline-none focus:border-emerald-500";

export default function TransactionForm({
  accounts,
  categories,
  transaction: tx,
  onSaved,
}: {
  transaction?: Transaction;
  onSaved?: () => void;
  accounts: Account[];
  categories: Category[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [type, setType] = useState<TransactionType>(tx?.type ?? "expense");
  const [amount, setAmount] = useState(tx?.amount ?? "");
  const [occurredOn, setOccurredOn] = useState(tx?.occurred_on ?? todayIso);
  const [description, setDescription] = useState(tx?.description ?? "");
  const [accountId, setAccountId] = useState(
    tx?.account_id ?? accounts[0]?.id ?? "",
  );
  const [destinationId, setDestinationId] = useState(
    tx?.destination_account_id ?? "",
  );
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? "");
  const [error, setError] = useState("");

  const isTransfer = type === "transfer";
  const categoryKind = type === "income" ? "income" : "expense";
  const availableCategories = categories.filter((c) => c.kind === categoryKind);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const parsedAmount = parseAmountInput(amount);

    if (parsedAmount === null) {
      setError("Informe um valor maior que zero, como 49,90.");
      return;
    }

    if (!accountId) {
      setError("Selecione a conta.");
      return;
    }

    if (isTransfer && (!destinationId || destinationId === accountId)) {
      setError("Escolha uma conta de destino diferente da origem.");
      return;
    }

    startTransition(async () => {
      try {
        await apiRequest(
          tx ? "PATCH" : "POST",
          tx ? `/transactions/${tx.id}` : "/transactions",
          {
            type,
            amount: parsedAmount,
            occurred_on: occurredOn,
            description: description.trim() || null,
            account_id: accountId,
            destination_account_id: isTransfer ? destinationId : null,
            category_id: isTransfer ? null : categoryId || null,
          },
        );

        if (tx) {
          onSaved?.();
          router.refresh();
          return;
        }
        setAmount("");
        setDescription("");
        setCategoryId("");
        setDestinationId("");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro inesperado.");
      }
    });
  }

  if (accounts.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
        Cadastre uma conta antes de registrar transações.
      </p>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-6 md:grid-cols-3 xl:grid-cols-6"
    >
      <h2 className="text-lg font-semibold md:col-span-full">
        {tx ? "Editar transação" : "Nova transação"}
      </h2>

      <div
        className="flex flex-wrap gap-2 md:col-span-full"
        role="radiogroup"
        aria-label="Tipo"
      >
        {(["expense", "income", "transfer"] as TransactionType[]).map(
          (option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={type === option}
              onClick={() => {
                if (option !== type) {
                  setType(option);
                  setCategoryId("");
                  setDestinationId("");
                }
              }}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                type === option
                  ? "bg-emerald-500 text-slate-950"
                  : "border border-slate-700 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {TRANSACTION_TYPE_LABELS[option]}
            </button>
          ),
        )}
      </div>

      <input
        required
        inputMode="decimal"
        placeholder="Valor (0,00)"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className={`${inputClass} md:col-span-1`}
        aria-label="Valor"
      />

      <input
        required
        type="date"
        value={occurredOn}
        onChange={(e) => setOccurredOn(e.target.value)}
        className={inputClass}
        aria-label="Data"
      />

      <select
        value={accountId}
        onChange={(e) => {
          setAccountId(e.target.value);
          setDestinationId("");
        }}
        className={inputClass}
        aria-label={isTransfer ? "Conta de origem" : "Conta"}
      >
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.name}
          </option>
        ))}
      </select>

      {isTransfer ? (
        <select
          value={destinationId}
          onChange={(e) => setDestinationId(e.target.value)}
          className={inputClass}
          aria-label="Conta de destino"
        >
          <option value="">Conta de destino</option>
          {accounts
            .filter((a) => a.id !== accountId)
            .map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
        </select>
      ) : (
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={inputClass}
          aria-label="Categoria"
        >
          <option value="">Sem categoria</option>
          {availableCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      )}

      <input
        maxLength={255}
        placeholder="Descrição (opcional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className={inputClass}
        aria-label="Descrição"
      />

      <button
        type="submit"
        disabled={isPending}
        className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
      >
        <Plus size={18} />
        {tx ? "Salvar" : "Registrar"}
      </button>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400 md:col-span-full"
        >
          {error}
        </div>
      )}
    </form>
  );
}

"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";

import { apiRequest } from "@/lib/client-api";
import {
  ACCOUNT_TYPE_LABELS,
  formatBRL,
  parseSignedAmountInput,
} from "@/lib/format";
import type { AccountBalance, AccountType } from "@/types/finance";

const inputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-white outline-none focus:border-emerald-500";

const ACCOUNT_TYPES = Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[];

export default function AccountsPanel({
  accounts,
  total,
}: {
  accounts: AccountBalance[];
  total: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("checking");
  const [institution, setInstitution] = useState("");
  const [initialBalance, setInitialBalance] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<AccountType>("checking");
  const [editInstitution, setEditInstitution] = useState("");

  const active = accounts.filter((a) => a.is_active);
  const inactive = accounts.filter((a) => !a.is_active);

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

    const balance = initialBalance.trim()
      ? parseSignedAmountInput(initialBalance)
      : "0.00";

    if (balance === null) {
      setError("Informe um saldo inicial válido, como 1.250,00.");
      return;
    }

    run(async () => {
      await apiRequest("POST", "/accounts", {
        name,
        account_type: accountType,
        institution: institution || null,
        initial_balance: balance,
      });
      setName("");
      setInstitution("");
      setInitialBalance("");
    });
  }

  function startEditing(account: AccountBalance) {
    setEditingId(account.id);
    setEditName(account.name);
    setEditType(account.account_type);
    setEditInstitution(account.institution ?? "");
    setError("");
  }

  function saveEdit(id: string) {
    run(async () => {
      await apiRequest("PATCH", `/accounts/${id}`, {
        name: editName,
        account_type: editType,
        institution: editInstitution || null,
      });
      setEditingId(null);
    });
  }

  function setActive(id: string, isActive: boolean) {
    if (!isActive && !window.confirm("Desativar esta conta? O histórico é mantido.")) {
      return;
    }
    run(() =>
      apiRequest("PATCH", `/accounts/${id}`, { is_active: isActive })
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="text-sm text-slate-400">Saldo total das contas ativas</p>
            <p className="mt-1 text-3xl font-bold">{formatBRL(total)}</p>
          </div>
        </div>
      </section>

      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-6 md:grid-cols-5"
      >
        <h2 className="text-lg font-semibold md:col-span-5">Nova conta</h2>

        <input
          required
          maxLength={100}
          placeholder="Nome (ex.: Nubank)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          aria-label="Nome da conta"
        />

        <select
          value={accountType}
          onChange={(e) => setAccountType(e.target.value as AccountType)}
          className={inputClass}
          aria-label="Tipo da conta"
        >
          {ACCOUNT_TYPES.map((type) => (
            <option key={type} value={type}>
              {ACCOUNT_TYPE_LABELS[type]}
            </option>
          ))}
        </select>

        <input
          maxLength={100}
          placeholder="Instituição (opcional)"
          value={institution}
          onChange={(e) => setInstitution(e.target.value)}
          className={inputClass}
          aria-label="Instituição"
        />

        <input
          placeholder="Saldo inicial (0,00)"
          value={initialBalance}
          onChange={(e) => setInitialBalance(e.target.value)}
          className={inputClass}
          aria-label="Saldo inicial"
          inputMode="decimal"
        />

        <button
          type="submit"
          disabled={isPending}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <Plus size={18} />
          Adicionar
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Contas ativas</h2>

        {active.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-slate-500">
            Nenhuma conta cadastrada ainda.
          </p>
        )}

        {active.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            editing={editingId === account.id}
            isPending={isPending}
            editName={editName}
            editType={editType}
            editInstitution={editInstitution}
            onEditName={setEditName}
            onEditType={setEditType}
            onEditInstitution={setEditInstitution}
            onStartEdit={() => startEditing(account)}
            onCancelEdit={() => setEditingId(null)}
            onSaveEdit={() => saveEdit(account.id)}
            onToggleActive={() => setActive(account.id, false)}
          />
        ))}
      </section>

      {inactive.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-400">Contas desativadas</h2>

          {inactive.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              editing={false}
              isPending={isPending}
              editName=""
              editType="checking"
              editInstitution=""
              onEditName={() => {}}
              onEditType={() => {}}
              onEditInstitution={() => {}}
              onStartEdit={() => {}}
              onCancelEdit={() => {}}
              onSaveEdit={() => {}}
              onToggleActive={() => setActive(account.id, true)}
            />
          ))}
        </section>
      )}
    </div>
  );
}

type AccountCardProps = {
  account: AccountBalance;
  editing: boolean;
  isPending: boolean;
  editName: string;
  editType: AccountType;
  editInstitution: string;
  onEditName: (value: string) => void;
  onEditType: (value: AccountType) => void;
  onEditInstitution: (value: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onToggleActive: () => void;
};

function AccountCard(props: AccountCardProps) {
  const { account, editing, isPending } = props;

  if (editing) {
    return (
      <div className="grid gap-3 rounded-2xl border border-emerald-500/40 bg-[#111827] p-5 md:grid-cols-4">
        <input
          value={props.editName}
          onChange={(e) => props.onEditName(e.target.value)}
          className={inputClass}
          aria-label="Nome da conta"
        />
        <select
          value={props.editType}
          onChange={(e) => props.onEditType(e.target.value as AccountType)}
          className={inputClass}
          aria-label="Tipo da conta"
        >
          {ACCOUNT_TYPES.map((type) => (
            <option key={type} value={type}>
              {ACCOUNT_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <input
          value={props.editInstitution}
          onChange={(e) => props.onEditInstitution(e.target.value)}
          placeholder="Instituição"
          className={inputClass}
          aria-label="Instituição"
        />
        <div className="flex gap-2">
          <button
            onClick={props.onSaveEdit}
            disabled={isPending || !props.editName.trim()}
            className="flex-1 rounded-xl bg-emerald-500 px-3 py-2.5 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Salvar
          </button>
          <button
            onClick={props.onCancelEdit}
            className="rounded-xl border border-slate-700 px-3 py-2.5 text-slate-300 hover:bg-slate-800"
            aria-label="Cancelar edição"
          >
            <X size={18} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-5">
      <div>
        <p className="font-semibold">
          {account.name}
          {!account.is_active && (
            <span className="ml-2 rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-300">
              Desativada
            </span>
          )}
        </p>
        <p className="text-sm text-slate-400">
          {ACCOUNT_TYPE_LABELS[account.account_type]}
          {account.institution ? ` · ${account.institution}` : ""}
        </p>
      </div>

      <div className="flex items-center gap-6">
        <p className="text-xl font-bold">{formatBRL(account.current_balance)}</p>

        <div className="flex gap-2">
          {account.is_active && (
            <button
              onClick={props.onStartEdit}
              disabled={isPending}
              aria-label={`Editar ${account.name}`}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
            >
              <Pencil size={18} />
            </button>
          )}

          <button
            onClick={props.onToggleActive}
            disabled={isPending}
            aria-label={account.is_active ? `Desativar ${account.name}` : `Reativar ${account.name}`}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            {account.is_active ? <Trash2 size={18} /> : <RotateCcw size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}

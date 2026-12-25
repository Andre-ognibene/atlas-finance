const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatBRL(value: string | number): string {
  return currency.format(typeof value === "string" ? Number(value) : value);
}

// Datas vêm como "YYYY-MM-DD". Formatadas à mão para evitar o deslocamento
// de fuso horário que ocorre ao criar um Date a partir da string.
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// Normaliza valores digitados em pt-BR ("1.234,56") ou em formato com
// ponto decimal ("1234.56"). Se houver vírgula, o ponto é separador de milhar.
function normalizeDecimal(input: string): string {
  const trimmed = input.trim();

  if (trimmed.includes(",") && !/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(trimmed)) return "";
  return trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : trimmed;
}

// Valor positivo com até duas casas decimais, ou null se inválido.
export function parseAmountInput(input: string): string | null {
  const normalized = normalizeDecimal(input);

  if (!/^\d{1,12}(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  return Number(normalized) > 0 ? normalized : null;
}

// Valor com sinal opcional (usado para saldo inicial), zero permitido.
export function parseSignedAmountInput(input: string): string | null {
  const trimmed = input.trim();
  const negative = trimmed.startsWith("-");
  const body = normalizeDecimal(negative ? trimmed.slice(1) : trimmed);

  if (!/^\d{1,12}(\.\d{1,2})?$/.test(body)) {
    return null;
  }

  return negative ? `-${body}` : body;
}

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "Conta corrente",
  savings: "Poupança",
  cash: "Dinheiro",
  digital_wallet: "Carteira digital",
};

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  income: "Receita",
  expense: "Despesa",
  transfer: "Transferência",
};

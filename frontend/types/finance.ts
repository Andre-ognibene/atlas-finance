export type AccountType = "checking" | "savings" | "cash" | "digital_wallet";

export interface Account {
  id: string;
  name: string;
  account_type: AccountType;
  institution: string | null;
  initial_balance: string;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AccountBalance extends Account {
  current_balance: string;
}

export interface AccountBalances {
  accounts: AccountBalance[];
  total_balance: string;
}

export type CategoryKind = "income" | "expense";

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type TransactionType = "income" | "expense" | "transfer";

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: string;
  occurred_on: string;
  description: string | null;
  account_id: string;
  account_name: string;
  destination_account_id: string | null;
  destination_account_name: string | null;
  category_id: string | null;
  category_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardSummary {
  has_accounts: boolean;
  has_categories: boolean;
  period: { date_from: string; date_to: string };
  total_balance: string;
  income_total: string;
  expense_total: string;
  net_total: string;
  expenses_by_category: {
    category_id: string | null;
    category_name: string;
    total: string;
  }[];
  monthly: { month: string; income: string; expense: string }[];
  recent_transactions: Transaction[];
}

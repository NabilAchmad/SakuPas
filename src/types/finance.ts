export type WalletType = 'ewallet' | 'bank' | 'cash';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  accentColor: string;
  icon: string;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export type BudgetBucket = 'needs' | 'wants' | 'savings';

export interface Category {
  id: string;
  label: string;
  icon: string;
  bucket: BudgetBucket;
  defaultType: 'expense' | 'income';
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  walletId: string;
  toWalletId?: string;
  categoryId: string;
  note: string;
  dateISO: string;
  source: 'manual' | 'ocr';
}

export interface BudgetRule {
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
  monthlyBudgetLimit: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
}

export type TransactionType = 'expense' | 'income';

export type BudgetBucket = 'needs' | 'wants' | 'savings';

export interface Category {
  id: string;
  label: string;
  icon: string;
  bucket: BudgetBucket;
  defaultType: TransactionType;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  note: string;
  dateISO: string;
  source: 'manual' | 'ocr' | 'notif';
  ewalletLabel?: string;
  isSavingsUsage?: boolean;
}

export interface BudgetRule {
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
  monthlyBudgetLimit: number;
  monthlySavingsTarget?: number;
  savingIntervalDays?: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDays?: number;
  deadlineISO?: string;
  lastSavedDateISO?: string;
}

import { BudgetBucket, BudgetRule, Category, Transaction, Wallet } from '../types/finance';

export const DEFAULT_WALLETS: Wallet[] = [
  {
    id: 'shopeepay',
    name: 'ShopeePay',
    type: 'ewallet',
    balance: 450000,
    color: '#EE4D2D',
    accentColor: '#FFF1EE',
    icon: 'shopping-bag',
  },
  {
    id: 'dana',
    name: 'DANA',
    type: 'ewallet',
    balance: 620000,
    color: '#118EEA',
    accentColor: '#EAF5FE',
    icon: 'smartphone',
  },
  {
    id: 'bank',
    name: 'Rekening Bank',
    type: 'bank',
    balance: 3250000,
    color: '#0F766E',
    accentColor: '#ECFDF5',
    icon: 'credit-card',
  },
  {
    id: 'cash',
    name: 'Tunai',
    type: 'cash',
    balance: 180000,
    color: '#D97706',
    accentColor: '#FEF3C7',
    icon: 'dollar-sign',
  },
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', label: 'Makan & Minum', icon: 'coffee', bucket: 'needs', defaultType: 'expense' },
  { id: 'transport', label: 'Transportasi', icon: 'navigation', bucket: 'needs', defaultType: 'expense' },
  { id: 'bills', label: 'Tagihan & Pulsa', icon: 'zap', bucket: 'needs', defaultType: 'expense' },
  { id: 'groceries', label: 'Belanja Harian', icon: 'shopping-cart', bucket: 'needs', defaultType: 'expense' },
  { id: 'snack', label: 'Jajan & Kopi', icon: 'smile', bucket: 'wants', defaultType: 'expense' },
  { id: 'entertainment', label: 'Hiburan & Game', icon: 'film', bucket: 'wants', defaultType: 'expense' },
  { id: 'shopping', label: 'Belanja Online', icon: 'package', bucket: 'wants', defaultType: 'expense' },
  { id: 'saving_tx', label: 'Tabungan / Invest', icon: 'trending-up', bucket: 'savings', defaultType: 'expense' },
  { id: 'salary', label: 'Gaji / Pemasukan', icon: 'briefcase', bucket: 'savings', defaultType: 'income' },
  { id: 'freelance', label: 'Bonus / Side Job', icon: 'award', bucket: 'savings', defaultType: 'income' },
  { id: 'transfer', label: 'Transfer / Top-Up', icon: 'repeat', bucket: 'needs', defaultType: 'expense' },
];

export const DEFAULT_BUDGET_RULE: BudgetRule = {
  needsPct: 50,
  wantsPct: 30,
  savingsPct: 20,
  monthlyBudgetLimit: 3500000,
};

export function formatIDR(amount: number, withPrefix = true): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = amount < 0 ? '-' : '';
  return withPrefix ? `${sign}Rp ${formatted}` : `${sign}${formatted}`;
}

export function formatCompactIDR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return formatIDR(amount);
}

/**
 * Evaluates simple calculator arithmetic (+, -, *, /) safely without eval().
 */
export function evaluateCalcExpression(expr: string): number {
  const normalized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[^0-9+\-*/.]/g, '');

  if (!normalized) return 0;

  const tokens = normalized.match(/(\d+(?:\.\d+)?|[+\-*/])/g);
  if (!tokens || tokens.length === 0) return 0;

  // First pass: * and /
  const stack: (number | string)[] = [];
  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (token === '*' || token === '/') {
      const prev = Number(stack.pop() ?? 0);
      const next = Number(tokens[i + 1] ?? 1);
      if (token === '*') {
        stack.push(prev * next);
      } else {
        stack.push(next === 0 ? prev : prev / next);
      }
      i += 2;
    } else if (token === '+' || token === '-') {
      stack.push(token);
      i += 1;
    } else {
      stack.push(Number(token));
      i += 1;
    }
  }

  // Second pass: + and -
  let result = Number(stack[0] ?? 0);
  if (Number.isNaN(result)) result = 0;
  for (let j = 1; j < stack.length; j += 2) {
    const op = stack[j];
    const val = Number(stack[j + 1] ?? 0);
    if (Number.isNaN(val)) continue;
    if (op === '+') result += val;
    if (op === '-') result -= val;
  }

  return Math.max(0, Math.round(result));
}

export interface MonthlyAnalytics {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  netCashflow: number;
  remainingBudget: number;
  safeToSpendToday: number;
  remainingDaysInMonth: number;
  spentToday: number;
  bucketStatus: Record<
    BudgetBucket,
    {
      label: string;
      spent: number;
      limit: number;
      ratio: number;
      status: 'aman' | 'waspada' | 'overbudget';
    }
  >;
  topCategories: Array<{
    categoryId: string;
    label: string;
    amount: number;
    pct: number;
    color: string;
  }>;
}

const BUCKET_LABELS: Record<BudgetBucket, string> = {
  needs: 'Kebutuhan (Needs)',
  wants: 'Keinginan (Wants)',
  savings: 'Tabungan (Savings)',
};

const TOP_CATEGORY_COLORS = ['#EE4D2D', '#118EEA', '#0F766E', '#D97706'];

export function computeMonthlyAnalytics(
  wallets: Wallet[],
  transactions: Transaction[],
  categories: Category[],
  budgetRule: BudgetRule,
  now: Date = new Date()
): MonthlyAnalytics {
  const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const remainingDaysInMonth = Math.max(1, daysInMonth - todayDate + 1);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  let monthlyIncome = 0;
  let monthlyExpense = 0;
  let spentToday = 0;

  const bucketSpent: Record<BudgetBucket, number> = {
    needs: 0,
    wants: 0,
    savings: 0,
  };

  const categoryTotals = new Map<string, number>();

  for (const tx of transactions) {
    const d = new Date(tx.dateISO);
    if (d.getFullYear() !== year || d.getMonth() !== month) continue;

    // Transfers move money between wallets; they do not count as income or expense
    if (tx.type === 'transfer') continue;

    if (tx.type === 'income') {
      monthlyIncome += tx.amount;
      continue;
    }

    // Expense
    monthlyExpense += tx.amount;
    if (d.getDate() === todayDate) {
      spentToday += tx.amount;
    }

    const cat = categoryMap.get(tx.categoryId);
    const bucket: BudgetBucket = cat?.bucket ?? 'wants';
    bucketSpent[bucket] += tx.amount;

    categoryTotals.set(tx.categoryId, (categoryTotals.get(tx.categoryId) ?? 0) + tx.amount);
  }

  const netCashflow = monthlyIncome - monthlyExpense;
  const activeBudgetLimit =
    budgetRule.monthlyBudgetLimit > 0 ? budgetRule.monthlyBudgetLimit : Math.max(monthlyIncome, 1);

  const remainingBudget = activeBudgetLimit - monthlyExpense;
  const safeToSpendToday = Math.max(0, Math.round(remainingBudget / remainingDaysInMonth));

  const makeBucketStatus = (bucket: BudgetBucket, pct: number) => {
    const limit = Math.round((activeBudgetLimit * pct) / 100);
    const spent = bucketSpent[bucket];
    const ratio = limit > 0 ? spent / limit : 0;
    const status: 'aman' | 'waspada' | 'overbudget' =
      ratio > 1 ? 'overbudget' : ratio >= 0.8 ? 'waspada' : 'aman';
    return {
      label: BUCKET_LABELS[bucket],
      spent,
      limit,
      ratio,
      status,
    };
  };

  const bucketStatus: MonthlyAnalytics['bucketStatus'] = {
    needs: makeBucketStatus('needs', budgetRule.needsPct),
    wants: makeBucketStatus('wants', budgetRule.wantsPct),
    savings: makeBucketStatus('savings', budgetRule.savingsPct),
  };

  const topCategories = Array.from(categoryTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([categoryId, amount], idx) => ({
      categoryId,
      label: categoryMap.get(categoryId)?.label ?? 'Lainnya',
      amount,
      pct: monthlyExpense > 0 ? Math.round((amount / monthlyExpense) * 100) : 0,
      color: TOP_CATEGORY_COLORS[idx % TOP_CATEGORY_COLORS.length],
    }));

  return {
    totalBalance,
    monthlyIncome,
    monthlyExpense,
    netCashflow,
    remainingBudget,
    safeToSpendToday,
    remainingDaysInMonth,
    spentToday,
    bucketStatus,
    topCategories,
  };
}

export function simulateGoalMonths(
  targetAmount: number,
  currentAmount: number,
  monthlySaving: number
): { monthsNeeded: number | null; remaining: number } {
  const remaining = Math.max(0, targetAmount - currentAmount);
  if (remaining === 0) return { monthsNeeded: 0, remaining: 0 };
  if (monthlySaving <= 0) return { monthsNeeded: null, remaining };
  return {
    monthsNeeded: Math.ceil(remaining / monthlySaving),
    remaining,
  };
}

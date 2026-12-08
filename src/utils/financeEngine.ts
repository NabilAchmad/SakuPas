import { BudgetBucket, BudgetRule, Category, Transaction } from '../types/finance';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', label: 'Makan', icon: 'coffee', bucket: 'needs', defaultType: 'expense' },
  { id: 'transport', label: 'Transport', icon: 'navigation', bucket: 'needs', defaultType: 'expense' },
  { id: 'bills', label: 'Tagihan', icon: 'zap', bucket: 'needs', defaultType: 'expense' },
  { id: 'snack', label: 'Jajan & Kopi', icon: 'smile', bucket: 'wants', defaultType: 'expense' },
  { id: 'shopping', label: 'Belanja', icon: 'shopping-bag', bucket: 'wants', defaultType: 'expense' },
  { id: 'entertainment', label: 'Hiburan', icon: 'film', bucket: 'wants', defaultType: 'expense' },
  { id: 'saving_tx', label: 'Tabungan', icon: 'trending-up', bucket: 'savings', defaultType: 'expense' },
  { id: 'salary', label: 'Gaji / Masuk', icon: 'briefcase', bucket: 'savings', defaultType: 'income' },
  { id: 'freelance', label: 'Bonus', icon: 'award', bucket: 'savings', defaultType: 'income' },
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

export function formatNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parseNumberInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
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

const TOP_CATEGORY_COLORS = ['#005C55', '#118EEA', '#D97706'];

export function computeMonthlyAnalytics(
  totalBalance: number,
  transactions: Transaction[],
  categories: Category[],
  budgetRule: BudgetRule,
  now: Date = new Date()
): MonthlyAnalytics {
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

  let savingsUsedThisMonth = 0;
  const categoryTotals = new Map<string, number>();

  for (const tx of transactions) {
    const d = new Date(tx.dateISO);
    if (d.getFullYear() !== year || d.getMonth() !== month) continue;

    if (tx.isSavingsUsage) {
      savingsUsedThisMonth += tx.amount;
      continue;
    }

    if (tx.type === 'income') {
      monthlyIncome += tx.amount;
      continue;
    }

    monthlyExpense += tx.amount;
    if (d.getDate() === todayDate) {
      spentToday += tx.amount;
    }

    const cat = categoryMap.get(tx.categoryId);
    const bucket: BudgetBucket = cat?.bucket ?? 'wants';
    bucketSpent[bucket] += tx.amount;

    categoryTotals.set(tx.categoryId, (categoryTotals.get(tx.categoryId) ?? 0) + tx.amount);
  }

  bucketSpent.savings = Math.max(0, bucketSpent.savings - savingsUsedThisMonth);

  const netCashflow = monthlyIncome - monthlyExpense;
  const activeBudgetLimit =
    budgetRule.monthlyBudgetLimit > 0 ? budgetRule.monthlyBudgetLimit : Math.max(monthlyIncome, 1);
  const reservedSavings = budgetRule.monthlySavingsTarget ?? 0;

  const remainingBudget = activeBudgetLimit - monthlyExpense - reservedSavings;
  const dailyBudgetAllowance = Math.max(0, Math.round(remainingBudget / remainingDaysInMonth));
  const safeToSpendToday = Math.max(0, Math.min(totalBalance, dailyBudgetAllowance));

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

export interface PeriodBudgetResult {
  totalDays: number;
  dailyTotal: number;
  monthlyEquivalent: number;
  monthlySavings: number;
  periodSavings: number;
  dailySpendable: number;
}

export function calculatePeriodBudget(
  amount: number,
  duration: number,
  unit: 'day' | 'month',
  savingsPct: number
): PeriodBudgetResult {
  const cleanAmount = Math.max(0, amount);
  const cleanDuration = Math.max(1, duration);
  const totalDays = unit === 'month' ? cleanDuration * 30 : cleanDuration;

  const dailyTotal = Math.round(cleanAmount / totalDays);
  const monthlyEquivalent = Math.round((cleanAmount / totalDays) * 30);
  const periodSavings = Math.round((cleanAmount * savingsPct) / 100);
  const monthlySavings = Math.round((monthlyEquivalent * savingsPct) / 100);
  const dailySpendable = Math.max(0, Math.round((cleanAmount - periodSavings) / totalDays));

  return {
    totalDays,
    dailyTotal,
    monthlyEquivalent,
    monthlySavings,
    periodSavings,
    dailySpendable,
  };
}

export interface DailyGoalPlan {
  remaining: number;
  targetDays: number;
  dailyRequired: number;
  cycleRequired: number;
  intervalDays: number;
  monthlyRequired: number;
  savedToday: boolean;
  canCoverFromBalance: boolean;
  incomeSharePct: number | null;
}

export function isSameDayISO(isoA?: string, now: Date = new Date()): boolean {
  if (!isoA) return false;
  const d = new Date(isoA);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function isSavedInCycle(
  isoA?: string,
  intervalDays: number = 1,
  now: Date = new Date()
): boolean {
  if (!isoA) return false;
  const cleanInterval = Math.max(1, Math.round(intervalDays));
  if (cleanInterval <= 1) return isSameDayISO(isoA, now);

  const d = new Date(isoA);
  const savedDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = Math.floor((todayStart - savedDay) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays < cleanInterval;
}

export function computeDailyGoalPlan(
  targetAmount: number,
  currentAmount: number,
  targetDays: number = 30,
  lastSavedDateISO: string | undefined,
  totalBalance: number,
  monthlyIncome: number,
  deadlineISO?: string,
  intervalDays: number = 1,
  now: Date = new Date()
): DailyGoalPlan {
  const remaining = Math.max(0, targetAmount - currentAmount);
  const cleanInterval = Math.max(1, Math.round(intervalDays));
  const savedToday = isSavedInCycle(lastSavedDateISO, cleanInterval, now);

  let remainingDays = Math.max(1, targetDays);
  if (deadlineISO) {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dl = new Date(deadlineISO);
    const dlStart = new Date(dl.getFullYear(), dl.getMonth(), dl.getDate()).getTime();
    const diffDays = Math.round((dlStart - todayStart) / (1000 * 60 * 60 * 24));
    remainingDays = Math.max(1, diffDays);
  }

  // If today's saving is already done, calculate requirement across the remaining days starting tomorrow
  const effectiveDays = savedToday ? Math.max(1, remainingDays - 1) : remainingDays;
  const dailyRequired = remaining > 0 ? Math.ceil(remaining / effectiveDays) : 0;
  const cycleRequired =
    remaining > 0 ? Math.min(remaining, dailyRequired * Math.min(cleanInterval, effectiveDays)) : 0;
  const monthlyRequired = dailyRequired * 30;
  const canCoverFromBalance = totalBalance >= cycleRequired;
  const incomeSharePct =
    monthlyIncome > 0 ? Math.round((monthlyRequired / monthlyIncome) * 100) : null;

  return {
    remaining,
    targetDays: remainingDays,
    dailyRequired,
    cycleRequired,
    intervalDays: cleanInterval,
    monthlyRequired,
    savedToday,
    canCoverFromBalance,
    incomeSharePct,
  };
}

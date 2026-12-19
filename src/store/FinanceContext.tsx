import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  BudgetRule,
  Category,
  SavingsGoal,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  DEFAULT_BUDGET_RULE,
  DEFAULT_CATEGORIES,
  MonthlyAnalytics,
  computeDailyGoalPlan,
  computeMonthlyAnalytics,
  isSavedInCycle,
} from '../utils/financeEngine';
import { syncSavingReminderNotification } from '../utils/savingNotifications';

const STORAGE_KEY = '@sakupas_unified_v1';

interface PersistedState {
  totalBalance: number;
  transactions: Transaction[];
  budgetRule: BudgetRule;
  goals: SavingsGoal[];
  notifAccessConfirmed: boolean;
}

interface AddTransactionInput {
  type: TransactionType;
  amount: number;
  categoryId: string;
  note: string;
  source?: 'manual' | 'ocr' | 'notif';
  ewalletLabel?: string;
}

interface FinanceContextValue {
  totalBalance: number;
  transactions: Transaction[];
  categories: Category[];
  budgetRule: BudgetRule;
  goals: SavingsGoal[];
  analytics: MonthlyAnalytics;
  isHydrated: boolean;
  notifAccessConfirmed: boolean;
  setNotifAccessConfirmed: (confirmed: boolean) => void;
  setTotalBalance: (balance: number) => void;
  addTransaction: (input: AddTransactionInput) => void;
  editTransaction: (
    id: string,
    updates: { type: TransactionType; amount: number; categoryId: string; note: string }
  ) => void;
  deleteTransaction: (id: string) => void;
  updateBudgetRule: (rule: Partial<BudgetRule>) => void;
  addGoal: (name: string, targetAmount: number, targetDays?: number, currentAmount?: number) => void;
  updateGoal: (
    goalId: string,
    updates: { name: string; targetAmount: number; targetDays: number }
  ) => void;
  deleteGoal: (goalId: string) => void;
  contributeGoal: (goalId: string, amount: number) => void;
  withdrawGoal: (goalId: string, amount: number, reason: string) => void;
  useSavings: (amount: number, reason: string) => void;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => { ok: boolean; message: string };
  hasSavedToday: boolean;
  clearAllData: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [totalBalance, setTotalBalanceState] = useState<number>(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgetRule, setBudgetRule] = useState<BudgetRule>(DEFAULT_BUDGET_RULE);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [notifAccessConfirmed, setNotifAccessConfirmed] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: PersistedState = JSON.parse(raw);
          if (typeof parsed.totalBalance === 'number') setTotalBalanceState(parsed.totalBalance);
          if (Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
          if (parsed.budgetRule) setBudgetRule(parsed.budgetRule);
          if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
          if (typeof parsed.notifAccessConfirmed === 'boolean') {
            setNotifAccessConfirmed(parsed.notifAccessConfirmed);
          }
        }
      } catch {
        // Fallback to clean empty state
      } finally {
        setIsHydrated(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const payload: PersistedState = {
      totalBalance,
      transactions,
      budgetRule,
      goals,
      notifAccessConfirmed,
    };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
  }, [totalBalance, transactions, budgetRule, goals, notifAccessConfirmed, isHydrated]);

  const analytics = useMemo(
    () => computeMonthlyAnalytics(totalBalance, transactions, DEFAULT_CATEGORIES, budgetRule),
    [totalBalance, transactions, budgetRule]
  );

  const setTotalBalance = (balance: number) => {
    setTotalBalanceState(Math.max(0, Math.round(balance)));
  };

  const addTransaction = useCallback((input: AddTransactionInput) => {
    if (input.amount <= 0) return;

    const cleanAmount = Math.round(input.amount);
    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: input.type,
      amount: cleanAmount,
      categoryId: input.categoryId,
      note: input.note.trim() || 'Transaksi',
      dateISO: new Date().toISOString(),
      source: input.source ?? 'manual',
      ewalletLabel: input.ewalletLabel,
    };

    setTransactions((prev) => [newTx, ...prev]);
    setTotalBalanceState((prev) =>
      input.type === 'income' ? prev + cleanAmount : prev - cleanAmount
    );

    if (input.type === 'expense' && input.categoryId === 'saving_tx') {
      setGoals((prev) =>
        prev.length === 0
          ? prev
          : prev.map((g, idx) =>
              idx === 0
                ? {
                    ...g,
                    currentAmount: g.currentAmount + cleanAmount,
                    lastSavedDateISO: newTx.dateISO,
                  }
                : g
            )
      );
    }
  }, []);

  const editTransaction = (
    id: string,
    updates: { type: TransactionType; amount: number; categoryId: string; note: string }
  ) => {
    const target = transactions.find((t) => t.id === id);
    const cleanAmount = Math.round(updates.amount);
    if (!target || cleanAmount <= 0) return;

    setTransactions((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              type: updates.type,
              amount: cleanAmount,
              categoryId: updates.categoryId,
              note: updates.note.trim() || 'Transaksi',
            }
          : t
      )
    );

    if (!target.isSavingsUsage) {
      setTotalBalanceState((prev) => {
        const reverted = target.type === 'income' ? prev - target.amount : prev + target.amount;
        return updates.type === 'income' ? reverted + cleanAmount : reverted - cleanAmount;
      });
    }
  };

  const deleteTransaction = (id: string) => {
    const target = transactions.find((t) => t.id === id);
    if (!target) return;

    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (target.isSavingsUsage) return;

    setTotalBalanceState((prev) =>
      target.type === 'income' ? prev - target.amount : prev + target.amount
    );
  };

  const updateBudgetRule = (rule: Partial<BudgetRule>) => {
    setBudgetRule((prev) => ({ ...prev, ...rule }));
  };

  const addGoal = (
    name: string,
    targetAmount: number,
    targetDays = 30,
    currentAmount = 0
  ) => {
    if (!name.trim() || targetAmount <= 0) return;
    const cleanDays = Math.max(1, Math.round(targetDays));
    const now = new Date();
    const deadline = new Date(now.getFullYear(), now.getMonth(), now.getDate() + cleanDays);
    const existingSavings =
      goals.length === 0 && currentAmount === 0 ? analytics.bucketStatus.savings.spent : 0;
    const initialAmount = Math.round(currentAmount > 0 ? currentAmount : existingSavings);

    setGoals((prev) => [
      ...prev,
      {
        id: `goal-${Date.now()}`,
        name: name.trim(),
        targetAmount: Math.round(targetAmount),
        currentAmount: initialAmount,
        targetDays: cleanDays,
        deadlineISO: deadline.toISOString(),
        lastSavedDateISO: initialAmount > 0 ? now.toISOString() : undefined,
      },
    ]);
  };

  const updateGoal = (
    goalId: string,
    updates: { name: string; targetAmount: number; targetDays: number }
  ) => {
    if (!updates.name.trim() || updates.targetAmount <= 0) return;
    const cleanDays = Math.max(1, Math.round(updates.targetDays));
    const now = new Date();
    const deadline = new Date(now.getFullYear(), now.getMonth(), now.getDate() + cleanDays);
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              name: updates.name.trim(),
              targetAmount: Math.round(updates.targetAmount),
              targetDays: cleanDays,
              deadlineISO: deadline.toISOString(),
            }
          : g
      )
    );
  };

  const deleteGoal = (goalId: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
  };

  const contributeGoal = (goalId: string, amount: number) => {
    if (amount <= 0) return;
    const cleanAmount = Math.round(amount);
    const nowISO = new Date().toISOString();
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              currentAmount: g.currentAmount + cleanAmount,
              lastSavedDateISO: nowISO,
            }
          : g
      )
    );
    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'expense',
      amount: cleanAmount,
      categoryId: 'saving_tx',
      note: 'Sisihkan Target Tabungan',
      dateISO: nowISO,
      source: 'manual',
    };
    setTransactions((prev) => [newTx, ...prev]);
    setTotalBalanceState((prev) => prev - cleanAmount);
  };

  const withdrawGoal = (goalId: string, amount: number, reason: string) => {
    if (amount <= 0) return;
    const cleanAmount = Math.round(amount);
    const goal = goals.find((g) => g.id === goalId);
    const goalLabel = goal?.name ?? 'Tabungan';

    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? { ...g, currentAmount: Math.max(0, g.currentAmount - cleanAmount) }
          : g
      )
    );

    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'expense',
      amount: cleanAmount,
      categoryId: 'saving_tx',
      note: `Pakai Tabungan (${goalLabel}): ${reason.trim()}`,
      dateISO: new Date().toISOString(),
      source: 'manual',
      isSavingsUsage: true,
    };

    setTransactions((prev) => [newTx, ...prev]);
  };

  const useSavings = (amount: number, reason: string) => {
    if (amount <= 0) return;
    const cleanAmount = Math.round(amount);
    const primaryGoal = goals[0];
    if (primaryGoal) {
      withdrawGoal(primaryGoal.id, cleanAmount, reason);
      return;
    }

    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'expense',
      amount: cleanAmount,
      categoryId: 'saving_tx',
      note: `Pakai Tabungan: ${reason.trim()}`,
      dateISO: new Date().toISOString(),
      source: 'manual',
      isSavingsUsage: true,
    };
    setTransactions((prev) => [newTx, ...prev]);
  };

  const savingIntervalDays = Math.max(1, budgetRule.savingIntervalDays ?? 1);

  const hasSavedToday = useMemo(() => {
    const now = new Date();
    return goals.some((g) => isSavedInCycle(g.lastSavedDateISO, savingIntervalDays, now));
  }, [goals, savingIntervalDays]);

  useEffect(() => {
    if (!isHydrated) return;
    const activeGoal = goals.find((g) => g.currentAmount < g.targetAmount);
    const plan = activeGoal
      ? computeDailyGoalPlan(
          activeGoal.targetAmount,
          activeGoal.currentAmount,
          activeGoal.targetDays ?? 30,
          activeGoal.lastSavedDateISO,
          totalBalance,
          analytics.monthlyIncome,
          activeGoal.deadlineISO,
          savingIntervalDays
        )
      : null;

    syncSavingReminderNotification(
      activeGoal?.name ?? null,
      plan?.cycleRequired ?? 0,
      hasSavedToday,
      notifAccessConfirmed,
      savingIntervalDays
    );
  }, [
    isHydrated,
    goals,
    totalBalance,
    analytics.monthlyIncome,
    hasSavedToday,
    notifAccessConfirmed,
    savingIntervalDays,
  ]);

  const exportBackupJson = () => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        totalBalance,
        transactions,
        budgetRule,
        goals,
        notifAccessConfirmed,
      },
      null,
      2
    );
  };

  const importBackupJson = (raw: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(raw.trim());
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        typeof parsed.totalBalance !== 'number' ||
        !Array.isArray(parsed.transactions) ||
        !parsed.budgetRule ||
        !Array.isArray(parsed.goals)
      ) {
        return {
          ok: false,
          message: 'Format JSON backup tidak valid. Pastikan memakai hasil export SakuPas.',
        };
      }
      setTotalBalanceState(Math.max(0, Math.round(parsed.totalBalance)));
      setTransactions(parsed.transactions);
      setBudgetRule({ ...DEFAULT_BUDGET_RULE, ...parsed.budgetRule });
      setGoals(parsed.goals);
      if (typeof parsed.notifAccessConfirmed === 'boolean') {
        setNotifAccessConfirmed(parsed.notifAccessConfirmed);
      }
      return {
        ok: true,
        message: `Berhasil memulihkan ${parsed.transactions.length} transaksi dan ${parsed.goals.length} target.`,
      };
    } catch {
      return {
        ok: false,
        message: 'Teks JSON tidak terbaca. Pastikan seluruh isi backup ditempel dengan lengkap.',
      };
    }
  };

  const clearAllData = () => {
    setTotalBalanceState(0);
    setTransactions([]);
    setBudgetRule(DEFAULT_BUDGET_RULE);
    setGoals([]);
    setNotifAccessConfirmed(false);
  };

  return (
    <FinanceContext.Provider
      value={{
        totalBalance,
        transactions,
        categories: DEFAULT_CATEGORIES,
        budgetRule,
        goals,
        analytics,
        isHydrated,
        notifAccessConfirmed,
        setNotifAccessConfirmed,
        setTotalBalance,
        addTransaction,
        editTransaction,
        deleteTransaction,
        updateBudgetRule,
        addGoal,
        updateGoal,
        deleteGoal,
        contributeGoal,
        withdrawGoal,
        useSavings,
        exportBackupJson,
        importBackupJson,
        hasSavedToday,
        clearAllData,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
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
} from '../utils/financeEngine';
import {
  CapturedWalletNotification,
  consumePendingWalletNotifications,
  subscribeWalletNotifications,
} from '../utils/nativeNotificationListener';
import { isGenuineTransactionNotification, parseReceiptText } from '../utils/receiptParser';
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
  deleteTransaction: (id: string) => void;
  updateBudgetRule: (rule: Partial<BudgetRule>) => void;
  addGoal: (name: string, targetAmount: number, targetDays?: number, currentAmount?: number) => void;
  contributeGoal: (goalId: string, amount: number) => void;
  withdrawGoal: (goalId: string, amount: number, reason: string) => void;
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
  }, []);

  const handleCapturedNotification = useCallback(
    (item: CapturedWalletNotification) => {
      if (!isGenuineTransactionNotification(item.text)) return;
      const parsed = parseReceiptText(item.text);
      if (parsed.amount <= 0) return;
      addTransaction({
        type: parsed.type,
        amount: parsed.amount,
        categoryId: parsed.categoryId,
        note: parsed.note,
        source: 'notif',
        ewalletLabel: parsed.ewalletLabel,
      });
    },
    [addTransaction]
  );

  useEffect(() => {
    if (!isHydrated) return;

    const flushPending = async () => {
      const pending = await consumePendingWalletNotifications();
      for (const item of pending) {
        handleCapturedNotification(item);
      }
    };

    flushPending();
    const unsubEvent = subscribeWalletNotifications(handleCapturedNotification);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        flushPending();
      }
    });

    return () => {
      unsubEvent();
      appSub.remove();
    };
  }, [isHydrated, handleCapturedNotification]);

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
    setGoals((prev) => [
      ...prev,
      {
        id: `goal-${Date.now()}`,
        name: name.trim(),
        targetAmount: Math.round(targetAmount),
        currentAmount: Math.round(currentAmount),
        targetDays: Math.max(1, Math.round(targetDays)),
      },
    ]);
  };

  const contributeGoal = (goalId: string, amount: number) => {
    if (amount <= 0) return;
    const nowISO = new Date().toISOString();
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId
          ? {
              ...g,
              currentAmount: g.currentAmount + Math.round(amount),
              lastSavedDateISO: nowISO,
            }
          : g
      )
    );
    addTransaction({
      type: 'expense',
      amount,
      categoryId: 'saving_tx',
      note: 'Sisihkan Target Tabungan',
      source: 'manual',
    });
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

  const hasSavedToday = useMemo(() => {
    const now = new Date();
    return goals.some((g) => {
      if (!g.lastSavedDateISO) return false;
      const d = new Date(g.lastSavedDateISO);
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    });
  }, [goals]);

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
          analytics.monthlyIncome
        )
      : null;

    syncSavingReminderNotification(
      activeGoal?.name ?? null,
      plan?.dailyRequired ?? 0,
      hasSavedToday,
      notifAccessConfirmed
    );
  }, [isHydrated, goals, totalBalance, analytics.monthlyIncome, hasSavedToday, notifAccessConfirmed]);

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
        deleteTransaction,
        updateBudgetRule,
        addGoal,
        contributeGoal,
        withdrawGoal,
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

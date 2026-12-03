import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  BudgetRule,
  Category,
  SavingsGoal,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';
import {
  DEFAULT_BUDGET_RULE,
  DEFAULT_CATEGORIES,
  DEFAULT_WALLETS,
  MonthlyAnalytics,
  computeMonthlyAnalytics,
} from '../utils/financeEngine';

const STORAGE_KEY = '@gila_finance_v1';

interface PersistedState {
  wallets: Wallet[];
  transactions: Transaction[];
  budgetRule: BudgetRule;
  goals: SavingsGoal[];
}

const INITIAL_GOALS: SavingsGoal[] = [
  {
    id: 'goal-1',
    name: 'Dana Darurat (3x Pengeluaran)',
    targetAmount: 10000000,
    currentAmount: 3250000,
  },
  {
    id: 'goal-2',
    name: 'Upgrade HP / Laptop',
    targetAmount: 6500000,
    currentAmount: 1400000,
  },
];

function createSeedTransactions(): Transaction[] {
  const now = new Date();
  const daysAgo = (d: number) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    return dt.toISOString();
  };
  return [
    {
      id: 'tx-seed-1',
      type: 'income',
      amount: 4500000,
      walletId: 'bank',
      categoryId: 'salary',
      note: 'Gaji Bulanan',
      dateISO: daysAgo(5),
      source: 'manual',
    },
    {
      id: 'tx-seed-2',
      type: 'transfer',
      amount: 300000,
      walletId: 'bank',
      toWalletId: 'shopeepay',
      categoryId: 'transfer',
      note: 'Top-Up ShopeePay dari Bank',
      dateISO: daysAgo(4),
      source: 'manual',
    },
    {
      id: 'tx-seed-3',
      type: 'expense',
      amount: 38500,
      walletId: 'shopeepay',
      categoryId: 'snack',
      note: 'Kopi Kenangan',
      dateISO: daysAgo(2),
      source: 'ocr',
    },
    {
      id: 'tx-seed-4',
      type: 'expense',
      amount: 24000,
      walletId: 'dana',
      categoryId: 'food',
      note: 'Makan Siang Warung',
      dateISO: daysAgo(1),
      source: 'manual',
    },
    {
      id: 'tx-seed-5',
      type: 'expense',
      amount: 55000,
      walletId: 'dana',
      categoryId: 'bills',
      note: 'Paket Data Bulanan',
      dateISO: daysAgo(0),
      source: 'manual',
    },
  ];
}

interface AddTransactionInput {
  type: TransactionType;
  amount: number;
  walletId: string;
  toWalletId?: string;
  categoryId: string;
  note: string;
  source?: 'manual' | 'ocr';
}

interface FinanceContextValue {
  wallets: Wallet[];
  transactions: Transaction[];
  categories: Category[];
  budgetRule: BudgetRule;
  goals: SavingsGoal[];
  analytics: MonthlyAnalytics;
  isHydrated: boolean;
  addTransaction: (input: AddTransactionInput) => void;
  deleteTransaction: (id: string) => void;
  updateBudgetRule: (rule: Partial<BudgetRule>) => void;
  addGoal: (name: string, targetAmount: number, currentAmount?: number) => void;
  contributeGoal: (goalId: string, amount: number, fromWalletId: string) => void;
  resetDemoData: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [wallets, setWallets] = useState<Wallet[]>(DEFAULT_WALLETS);
  const [transactions, setTransactions] = useState<Transaction[]>(createSeedTransactions);
  const [budgetRule, setBudgetRule] = useState<BudgetRule>(DEFAULT_BUDGET_RULE);
  const [goals, setGoals] = useState<SavingsGoal[]>(INITIAL_GOALS);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: PersistedState = JSON.parse(raw);
          if (parsed.wallets?.length) setWallets(parsed.wallets);
          if (Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
          if (parsed.budgetRule) setBudgetRule(parsed.budgetRule);
          if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
        }
      } catch {
        // Fallback to seed data on storage read error
      } finally {
        setIsHydrated(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const payload: PersistedState = { wallets, transactions, budgetRule, goals };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
  }, [wallets, transactions, budgetRule, goals, isHydrated]);

  const analytics = useMemo(
    () => computeMonthlyAnalytics(wallets, transactions, DEFAULT_CATEGORIES, budgetRule),
    [wallets, transactions, budgetRule]
  );

  const addTransaction = (input: AddTransactionInput) => {
    if (input.amount <= 0) return;

    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: input.type,
      amount: Math.round(input.amount),
      walletId: input.walletId,
      toWalletId: input.type === 'transfer' ? input.toWalletId : undefined,
      categoryId: input.categoryId,
      note: input.note.trim() || (input.type === 'transfer' ? 'Transfer Dompet' : 'Transaksi'),
      dateISO: new Date().toISOString(),
      source: input.source ?? 'manual',
    };

    setTransactions((prev) => [newTx, ...prev]);

    setWallets((prev) =>
      prev.map((w) => {
        if (input.type === 'income' && w.id === input.walletId) {
          return { ...w, balance: w.balance + newTx.amount };
        }
        if (input.type === 'expense' && w.id === input.walletId) {
          return { ...w, balance: w.balance - newTx.amount };
        }
        if (input.type === 'transfer') {
          if (w.id === input.walletId) {
            return { ...w, balance: w.balance - newTx.amount };
          }
          if (w.id === input.toWalletId) {
            return { ...w, balance: w.balance + newTx.amount };
          }
        }
        return w;
      })
    );
  };

  const deleteTransaction = (id: string) => {
    const target = transactions.find((t) => t.id === id);
    if (!target) return;

    setTransactions((prev) => prev.filter((t) => t.id !== id));
    setWallets((prev) =>
      prev.map((w) => {
        if (target.type === 'income' && w.id === target.walletId) {
          return { ...w, balance: w.balance - target.amount };
        }
        if (target.type === 'expense' && w.id === target.walletId) {
          return { ...w, balance: w.balance + target.amount };
        }
        if (target.type === 'transfer') {
          if (w.id === target.walletId) {
            return { ...w, balance: w.balance + target.amount };
          }
          if (w.id === target.toWalletId) {
            return { ...w, balance: w.balance - target.amount };
          }
        }
        return w;
      })
    );
  };

  const updateBudgetRule = (rule: Partial<BudgetRule>) => {
    setBudgetRule((prev) => ({ ...prev, ...rule }));
  };

  const addGoal = (name: string, targetAmount: number, currentAmount = 0) => {
    if (!name.trim() || targetAmount <= 0) return;
    setGoals((prev) => [
      ...prev,
      {
        id: `goal-${Date.now()}`,
        name: name.trim(),
        targetAmount: Math.round(targetAmount),
        currentAmount: Math.round(currentAmount),
      },
    ]);
  };

  const contributeGoal = (goalId: string, amount: number, fromWalletId: string) => {
    if (amount <= 0) return;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goalId ? { ...g, currentAmount: g.currentAmount + Math.round(amount) } : g
      )
    );
    addTransaction({
      type: 'expense',
      amount,
      walletId: fromWalletId,
      categoryId: 'saving_tx',
      note: 'Setor Target Tabungan',
      source: 'manual',
    });
  };

  const resetDemoData = () => {
    setWallets(DEFAULT_WALLETS);
    setTransactions(createSeedTransactions());
    setBudgetRule(DEFAULT_BUDGET_RULE);
    setGoals(INITIAL_GOALS);
  };

  return (
    <FinanceContext.Provider
      value={{
        wallets,
        transactions,
        categories: DEFAULT_CATEGORIES,
        budgetRule,
        goals,
        analytics,
        isHydrated,
        addTransaction,
        deleteTransaction,
        updateBudgetRule,
        addGoal,
        contributeGoal,
        resetDemoData,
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

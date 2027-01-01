'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AppState,
  Category,
  CategoryGroup,
  SecuritySettings,
  Transaction,
  TransactionType,
  Wallet,
  WalletType,
} from '@/lib/types';
import { INITIAL_STATE } from '@/lib/seed';
import { usePathname } from 'next/navigation';
import { db, loadState } from '@/lib/db';
import { formatShortDateId, getCurrentIsoDate, getCurrentTime } from '@/lib/format';

const STORAGE_KEY = 'monetra_state_v2';

interface ToastMessage {
  text: string;
  tone?: 'default' | 'income' | 'expense' | 'transfer';
}

interface AddTransactionInput {
  type: TransactionType;
  title: string;
  amount: number;
  category: string;
  categoryIcon: string;
  walletId: string;
  toWalletId?: string;
  date?: string;
  time?: string;
  note?: string;
}

interface FinanceContextValue {
  state: AppState;
  hydrated: boolean;
  isBalanceHidden: boolean;
  isLocked: boolean;
  toast: ToastMessage | null;
  toggleBalanceHidden: () => void;
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  lockApp: () => void;
  unlockApp: () => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  // Wallets
  addWallet: (wallet: {
    name: string;
    type: WalletType;
    lastDigits: string;
    balance: number;
  }) => Wallet;
  updateWallet: (
    id: string,
    patch: { name: string; type: WalletType; lastDigits: string; balance: number }
  ) => void;
  deleteWallet: (id: string) => boolean;
  // Transactions
  addTransaction: (tx: AddTransactionInput) => Transaction;
  updateTransaction: (id: string, tx: AddTransactionInput) => boolean;
  deleteTransaction: (id: string) => boolean;
  // Savings
  addSavingsTarget: (
    name: string,
    target: number,
    initialSaved?: number,
    walletId?: string
  ) => boolean;
  adjustSavingsTarget: (
    targetId: string,
    amount: number,
    kind: 'deposit' | 'withdraw',
    note?: string,
    walletId?: string
  ) => boolean;
  deleteSavingsTarget: (id: string) => void;
  // Emergency Fund
  adjustEmergencyFund: (
    amount: number,
    kind: 'add' | 'claim',
    note?: string,
    walletId?: string
  ) => boolean;
  updateEmergencyTarget: (monthlyExpenseBase: number, targetMonths: number) => void;
  // Categories
  addCategory: (group: CategoryGroup, name: string, icon: string) => void;
  updateCategory: (
    group: CategoryGroup,
    id: string,
    name: string,
    icon: string
  ) => void;
  deleteCategory: (group: CategoryGroup, id: string) => void;
  // Profile & Security
  updateProfile: (name: string, photoDataUrl: string | null) => void;
  updateSecurity: (security: SecuritySettings) => void;
  // Backup / Reset
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => boolean;
  resetDemoData: () => void;
  // Computed totals
  totalWalletBalance: number;
  totalSavingsSaved: number;
  totalSavingsTarget: number;
  totalAssets: number;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function applyTxDeltaToWallets(
  wallets: Wallet[],
  tx: Pick<Transaction, 'type' | 'amount' | 'walletId' | 'toWalletId'>,
  direction: 1 | -1
): Wallet[] {
  return wallets.map((w) => {
    if (tx.type === 'income' && w.id === tx.walletId) {
      return { ...w, balance: w.balance + tx.amount * direction };
    }
    if (tx.type === 'expense' && w.id === tx.walletId) {
      return { ...w, balance: Math.max(0, w.balance - tx.amount * direction) };
    }
    if (tx.type === 'transfer') {
      if (w.id === tx.walletId) {
        return { ...w, balance: w.balance - tx.amount * direction };
      }
      if (w.id === tx.toWalletId) {
        return { ...w, balance: w.balance + tx.amount * direction };
      }
    }
    return w;
  });
}

function walletDefaultsForType(type: WalletType): {
  icon: string;
  tone: Wallet['tone'];
} {
  if (type === 'ewallet') return { icon: 'account_balance_wallet', tone: 'savings' };
  if (type === 'cash') return { icon: 'payments', tone: 'income' };
  return { icon: 'account_balance', tone: 'transfer' };
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [isBalanceHidden, setIsBalanceHidden] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const server = useRef({ fundId: '', initial: new Map<string, number>() });
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const stateRef = useRef(state);
  stateRef.current = state;
  const authPage = /^\/(login|register)/.test(usePathname());

  const reload = useCallback(async () => {
    try {
      const { state: next, ...meta } = await loadState();
      server.current = meta;
      setState((prev) => ({ ...prev, ...next }));
    } catch {
      setToast({ text: 'Gagal memuat data. Periksa koneksi.', tone: 'expense' });
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (authPage) { setHydrated(true); return; }
    (async () => {
      try {
        const local = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        setState((prev) => ({ ...prev, theme: local.theme === 'dark' ? 'dark' : 'light', security: local.security ?? prev.security }));
      } catch {}
      const { data } = await db.auth.getSession();
      if (!data.session && (await db.auth.signInAnonymously()).error) { window.location.href = '/login'; return; }
      await reload();
    })();
  }, [authPage, reload]);

  // Only device preferences stay in the browser; money data lives in Supabase.
  useEffect(() => {
    if (hydrated && !authPage) localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: state.theme, security: state.security }));
  }, [state.theme, state.security, hydrated, authPage]);

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (state.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [state.theme]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'default') => {
    setToast({ text, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  const toggleBalanceHidden = useCallback(() => {
    setIsBalanceHidden((prev) => !prev);
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const setTheme = useCallback((theme: 'light' | 'dark') => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const lockApp = useCallback(() => setIsLocked(true), []);
  const unlockApp = useCallback(() => setIsLocked(false), []);

  // Wallets
  const addWallet = useCallback(
    (input: { name: string; type: WalletType; lastDigits: string; balance: number }): Wallet => {
      const defaults = walletDefaultsForType(input.type);
      const newWallet: Wallet = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        shortName: input.name.trim(),
        type: input.type,
        lastDigits: input.lastDigits.replace(/\D/g, '').slice(0, 4),
        balance: Math.max(0, Math.round(input.balance || 0)),
        tone: defaults.tone,
        icon: defaults.icon,
      };
      setState((prev) => ({ ...prev, wallets: [...prev.wallets, newWallet] }));
      showToast(`Dompet "${newWallet.shortName}" ditambahkan`, 'income');
      return newWallet;
    },
    [showToast]
  );

  const updateWallet = useCallback(
    (
      id: string,
      patch: { name: string; type: WalletType; lastDigits: string; balance: number }
    ) => {
      const defaults = walletDefaultsForType(patch.type);
      setState((prev) => ({
        ...prev,
        wallets: prev.wallets.map((w) =>
          w.id === id
            ? {
                ...w,
                name: patch.name.trim(),
                shortName: patch.name.trim().split('—')[0].trim() || patch.name.trim(),
                type: patch.type,
                lastDigits: patch.lastDigits.replace(/\D/g, '').slice(0, 4),
                balance: Math.max(0, Math.round(patch.balance || 0)),
                tone: defaults.tone,
                icon: defaults.icon,
              }
            : w
        ),
      }));
      showToast('Dompet berhasil diperbarui', 'income');
    },
    [showToast]
  );

  const deleteWallet = useCallback(
    (id: string): boolean => {
      let deleted = false;
      setState((prev) => {
        const exists = prev.wallets.some((w) => w.id === id);
        if (!exists) return prev;
        deleted = true;
        return {
          ...prev,
          wallets: prev.wallets.filter((w) => w.id !== id),
        };
      });
      if (deleted) {
        showToast('Dompet dihapus');
      }
      return deleted;
    },
    [showToast]
  );

  // Transactions
  const addTransaction = useCallback(
    (input: AddTransactionInput): Transaction => {
      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        type: input.type,
        title: input.title.trim() || input.category,
        amount: Math.max(1, Math.round(input.amount)),
        category: input.category,
        categoryIcon: input.categoryIcon || 'more_horiz',
        walletId: input.walletId,
        toWalletId: input.toWalletId,
        date: input.date || getCurrentIsoDate(),
        time: input.time || getCurrentTime(),
        note: input.note?.trim() || '',
      };
      setState((prev) => ({
        ...prev,
        transactions: [newTx, ...prev.transactions],
        wallets: applyTxDeltaToWallets(prev.wallets, newTx, 1),
      }));
      const tone =
        newTx.type === 'income'
          ? 'income'
          : newTx.type === 'expense'
          ? 'expense'
          : 'transfer';
      showToast(
        newTx.type === 'income'
          ? `${newTx.category} +Rp ${newTx.amount.toLocaleString('id-ID')} dicatat`
          : newTx.type === 'expense'
          ? `${newTx.category} Rp ${newTx.amount.toLocaleString('id-ID')} dicatat`
          : `Transfer Rp ${newTx.amount.toLocaleString('id-ID')} selesai`,
        tone
      );
      return newTx;
    },
    [showToast]
  );

  const updateTransaction = useCallback(
    (id: string, input: AddTransactionInput): boolean => {
      let updated = false;
      setState((prev) => {
        const existing = prev.transactions.find((t) => t.id === id);
        if (!existing) return prev;
        updated = true;
        // Revert old wallet impact, apply new wallet impact
        const revertedWallets = applyTxDeltaToWallets(prev.wallets, existing, -1);
        const nextTx: Transaction = {
          ...existing,
          type: input.type,
          title: input.title.trim() || input.category,
          amount: Math.max(1, Math.round(input.amount)),
          category: input.category,
          categoryIcon: input.categoryIcon || existing.categoryIcon,
          walletId: input.walletId,
          toWalletId: input.toWalletId,
          date: input.date || existing.date,
          time: input.time || existing.time,
          note: input.note?.trim() ?? existing.note,
        };
        const nextWallets = applyTxDeltaToWallets(revertedWallets, nextTx, 1);
        return {
          ...prev,
          transactions: prev.transactions.map((t) => (t.id === id ? nextTx : t)),
          wallets: nextWallets,
        };
      });
      if (updated) showToast('Transaksi berhasil diperbarui', 'income');
      return updated;
    },
    [showToast]
  );

  const deleteTransaction = useCallback(
    (id: string): boolean => {
      let deleted = false;
      setState((prev) => {
        const existing = prev.transactions.find((t) => t.id === id);
        if (!existing) return prev;
        deleted = true;
        return {
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
          wallets: applyTxDeltaToWallets(prev.wallets, existing, -1),
        };
      });
      if (deleted) showToast('Transaksi dihapus & saldo disesuaikan');
      return deleted;
    },
    [showToast]
  );

  // Savings
  const addSavingsTarget = useCallback(
    (
      name: string,
      target: number,
      initialSaved = 0,
      walletId?: string
    ): boolean => {
      const cleanName = name.trim();
      if (!cleanName || target <= 0) return false;
      const saved = Math.max(0, Math.round(initialSaved));
      const linkedWallet =
        saved > 0 && walletId
          ? state.wallets.find((w) => w.id === walletId)
          : undefined;

      if (linkedWallet && linkedWallet.balance < saved) {
        showToast(
          `Saldo ${linkedWallet.shortName} tidak mencukupi`,
          'expense'
        );
        return false;
      }

      const newTarget = {
        id: `sav-${Date.now()}`,
        name: cleanName,
        saved,
        target: Math.round(target),
      };
      const sourceLabel = linkedWallet
        ? `Dari ${linkedWallet.shortName}`
        : 'Di luar dompet';
      setState((prev) => ({
        ...prev,
        wallets: linkedWallet
          ? prev.wallets.map((w) =>
              w.id === linkedWallet.id
                ? { ...w, balance: Math.max(0, w.balance - saved) }
                : w
            )
          : prev.wallets,
        savingsTargets: [...prev.savingsTargets, newTarget],
        savingsActivities:
          saved > 0
            ? [
                {
                  id: `sact-${Date.now()}`,
                  targetId: newTarget.id,
                  title: `Dana Awal ${cleanName}`,
                  subtitle: `${sourceLabel} • ${formatShortDateId(getCurrentIsoDate())}`,
                  amount: saved,
                  kind: 'deposit',
                  date: getCurrentIsoDate(),
                },
                ...prev.savingsActivities,
              ]
            : prev.savingsActivities,
      }));
      showToast(
        linkedWallet
          ? `Target "${cleanName}" dibuat dari ${linkedWallet.shortName}`
          : `Target "${cleanName}" dibuat`,
        'income'
      );
      return true;
    },
    [showToast, state.wallets]
  );

  const adjustSavingsTarget = useCallback(
    (
      targetId: string,
      amount: number,
      kind: 'deposit' | 'withdraw',
      note?: string,
      walletId?: string
    ): boolean => {
      const cleanAmt = Math.max(0, Math.round(amount));
      if (cleanAmt <= 0) return false;
      const tgt = state.savingsTargets.find((t) => t.id === targetId);
      if (!tgt) return false;
      const linkedWallet = walletId
        ? state.wallets.find((w) => w.id === walletId)
        : undefined;

      if (kind === 'deposit' && linkedWallet && linkedWallet.balance < cleanAmt) {
        showToast(
          `Saldo ${linkedWallet.shortName} tidak mencukupi`,
          'expense'
        );
        return false;
      }

      const applied =
        kind === 'deposit' ? cleanAmt : Math.min(cleanAmt, tgt.saved);
      if (applied <= 0) {
        showToast('Saldo target tabungan masih Rp 0', 'expense');
        return false;
      }

      const sourceLabel = linkedWallet
        ? kind === 'deposit'
          ? `Dari ${linkedWallet.shortName}`
          : `Ke ${linkedWallet.shortName}`
        : 'Di luar dompet';

      setState((prev) => ({
        ...prev,
        wallets: linkedWallet
          ? prev.wallets.map((w) =>
              w.id === linkedWallet.id
                ? {
                    ...w,
                    balance:
                      kind === 'deposit'
                        ? Math.max(0, w.balance - applied)
                        : w.balance + applied,
                  }
                : w
            )
          : prev.wallets,
        savingsTargets: prev.savingsTargets.map((t) =>
          t.id === targetId
            ? {
                ...t,
                saved:
                  kind === 'deposit'
                    ? t.saved + applied
                    : Math.max(0, t.saved - applied),
              }
            : t
        ),
        savingsActivities: [
          {
            id: `sact-${Date.now()}`,
            targetId,
            title:
              note?.trim() ||
              (kind === 'deposit'
                ? `Setoran ${tgt.name}`
                : `Penarikan ${tgt.name}`),
            subtitle: `${sourceLabel} • ${formatShortDateId(getCurrentIsoDate())}`,
            amount: applied,
            kind,
            date: getCurrentIsoDate(),
          },
          ...prev.savingsActivities,
        ],
      }));
      showToast(
        linkedWallet
          ? kind === 'deposit'
            ? `Dipindah Rp ${applied.toLocaleString('id-ID')} dari ${linkedWallet.shortName}`
            : `Dikembalikan Rp ${applied.toLocaleString('id-ID')} ke ${linkedWallet.shortName}`
          : kind === 'deposit'
          ? `Tabungan +Rp ${applied.toLocaleString('id-ID')} ditambahkan`
          : `Penarikan Rp ${applied.toLocaleString('id-ID')} dicatat`,
        kind === 'deposit' ? 'income' : 'transfer'
      );
      return true;
    },
    [showToast, state.savingsTargets, state.wallets]
  );

  const deleteSavingsTarget = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        savingsTargets: prev.savingsTargets.filter((t) => t.id !== id),
      }));
      showToast('Target tabungan dihapus');
    },
    [showToast]
  );

  // Emergency Fund
  const adjustEmergencyFund = useCallback(
    (
      amount: number,
      kind: 'add' | 'claim',
      note?: string,
      walletId?: string
    ): boolean => {
      const cleanAmt = Math.max(0, Math.round(amount));
      if (cleanAmt <= 0) return false;
      const linkedWallet = walletId
        ? state.wallets.find((w) => w.id === walletId)
        : undefined;

      if (kind === 'add' && linkedWallet && linkedWallet.balance < cleanAmt) {
        showToast(
          `Saldo ${linkedWallet.shortName} tidak mencukupi`,
          'expense'
        );
        return false;
      }

      const applied =
        kind === 'add'
          ? cleanAmt
          : Math.min(cleanAmt, state.emergencyFund.balance);
      if (applied <= 0) {
        showToast('Saldo dana darurat masih Rp 0', 'expense');
        return false;
      }

      const sourceLabel = linkedWallet
        ? kind === 'add'
          ? `Dari ${linkedWallet.shortName}`
          : `Ke ${linkedWallet.shortName}`
        : 'Di luar dompet';

      setState((prev) => ({
        ...prev,
        wallets: linkedWallet
          ? prev.wallets.map((w) =>
              w.id === linkedWallet.id
                ? {
                    ...w,
                    balance:
                      kind === 'add'
                        ? Math.max(0, w.balance - applied)
                        : w.balance + applied,
                  }
                : w
            )
          : prev.wallets,
        emergencyFund: {
          ...prev.emergencyFund,
          balance:
            kind === 'add'
              ? prev.emergencyFund.balance + applied
              : Math.max(0, prev.emergencyFund.balance - applied),
          activities: [
            {
              id: `em-${Date.now()}`,
              title:
                note?.trim() ||
                (kind === 'add'
                  ? 'Penambahan Alokasi Dana'
                  : 'Penggunaan Dana Darurat'),
              subtitle: `${sourceLabel} • ${formatShortDateId(getCurrentIsoDate())}`,
              amount: applied,
              kind,
              date: getCurrentIsoDate(),
            },
            ...prev.emergencyFund.activities,
          ],
        },
      }));
      showToast(
        linkedWallet
          ? kind === 'add'
            ? `Dipindah Rp ${applied.toLocaleString('id-ID')} dari ${linkedWallet.shortName}`
            : `Dikembalikan Rp ${applied.toLocaleString('id-ID')} ke ${linkedWallet.shortName}`
          : kind === 'add'
          ? `Dana darurat +Rp ${applied.toLocaleString('id-ID')}`
          : `Dana darurat -Rp ${applied.toLocaleString('id-ID')}`,
        kind === 'add' ? 'income' : 'transfer'
      );
      return true;
    },
    [showToast, state.emergencyFund.balance, state.wallets]
  );

  const updateEmergencyTarget = useCallback(
    (monthlyExpenseBase: number, targetMonths: number) => {
      setState((prev) => ({
        ...prev,
        emergencyFund: {
          ...prev.emergencyFund,
          monthlyExpenseBase: Math.max(100_000, Math.round(monthlyExpenseBase)),
          targetMonths: Math.max(1, Math.min(24, Math.round(targetMonths))),
        },
      }));
      showToast('Target dana darurat diperbarui', 'income');
    },
    [showToast]
  );

  // Categories
  const addCategory = useCallback(
    (group: CategoryGroup, name: string, icon: string) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const newCat: Category = {
        id: `cat-${Date.now()}`,
        name: cleanName,
        icon,
        isDefault: false,
      };
      setState((prev) => ({
        ...prev,
        categories: {
          ...prev.categories,
          [group]: [newCat, ...prev.categories[group]],
        },
      }));
      showToast('Kategori baru ditambahkan', 'income');
    },
    [showToast]
  );

  const updateCategory = useCallback(
    (group: CategoryGroup, id: string, name: string, icon: string) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      setState((prev) => ({
        ...prev,
        categories: {
          ...prev.categories,
          [group]: prev.categories[group].map((c) =>
            c.id === id ? { ...c, name: cleanName, icon } : c
          ),
        },
      }));
      showToast('Kategori berhasil diperbarui', 'income');
    },
    [showToast]
  );

  const deleteCategory = useCallback(
    (group: CategoryGroup, id: string) => {
      setState((prev) => ({
        ...prev,
        categories: {
          ...prev.categories,
          [group]: prev.categories[group].filter((c) => c.id !== id),
        },
      }));
      showToast('Kategori dihapus');
    },
    [showToast]
  );

  // Profile & Security
  const updateProfile = useCallback(
    (name: string, photoDataUrl: string | null) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      setState((prev) => ({
        ...prev,
        profile: { name: cleanName, photoDataUrl },
      }));
      showToast('Profil berhasil diperbarui', 'income');
    },
    [showToast]
  );

  const updateSecurity = useCallback(
    (security: SecuritySettings) => {
      setState((prev) => ({ ...prev, security }));
      showToast('Pengaturan keamanan disimpan', 'income');
    },
    [showToast]
  );

  // Backup & Restore
  const exportBackupJson = useCallback(() => {
    const label = `Hari ini, ${getCurrentTime()}`;
    setState((prev) => ({ ...prev, lastBackupAt: label }));
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importBackupJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppState>;
        if (!parsed.wallets || !parsed.transactions) {
          showToast('Format cadangan tidak valid', 'expense');
          return false;
        }
        setState((prev) => ({
          ...prev,
          ...parsed,
          lastBackupAt: `Dipulihkan ${getCurrentTime()}`,
        }));
        showToast('Data berhasil dipulihkan', 'income');
        return true;
      } catch {
        showToast('Gagal membaca file cadangan', 'expense');
        return false;
      }
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    setState(INITIAL_STATE);
    showToast('Semua data berhasil diatur ulang ke 0');
  }, [showToast]);

  const totalWalletBalance = useMemo(
    () => state.wallets.reduce((sum, w) => sum + w.balance, 0),
    [state.wallets]
  );

  const totalSavingsSaved = useMemo(
    () => state.savingsTargets.reduce((sum, t) => sum + t.saved, 0),
    [state.savingsTargets]
  );

  const totalSavingsTarget = useMemo(
    () => state.savingsTargets.reduce((sum, t) => sum + t.target, 0),
    [state.savingsTargets]
  );

  const totalAssets = useMemo(
    () => totalWalletBalance + totalSavingsSaved + state.emergencyFund.balance,
    [totalWalletBalance, totalSavingsSaved, state.emergencyFund.balance]
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      state,
      hydrated,
      isBalanceHidden,
      isLocked,
      toast,
      toggleBalanceHidden,
      toggleTheme,
      setTheme,
      lockApp,
      unlockApp,
      showToast,
      addWallet,
      updateWallet,
      deleteWallet,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addSavingsTarget,
      adjustSavingsTarget,
      deleteSavingsTarget,
      adjustEmergencyFund,
      updateEmergencyTarget,
      addCategory,
      updateCategory,
      deleteCategory,
      updateProfile,
      updateSecurity,
      exportBackupJson,
      importBackupJson,
      resetDemoData,
      totalWalletBalance,
      totalSavingsSaved,
      totalSavingsTarget,
      totalAssets,
    }),
    [
      state,
      hydrated,
      isBalanceHidden,
      isLocked,
      toast,
      toggleBalanceHidden,
      toggleTheme,
      setTheme,
      lockApp,
      unlockApp,
      showToast,
      addWallet,
      updateWallet,
      deleteWallet,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addSavingsTarget,
      adjustSavingsTarget,
      deleteSavingsTarget,
      adjustEmergencyFund,
      updateEmergencyTarget,
      addCategory,
      updateCategory,
      deleteCategory,
      updateProfile,
      updateSecurity,
      exportBackupJson,
      importBackupJson,
      resetDemoData,
      totalWalletBalance,
      totalSavingsSaved,
      totalSavingsTarget,
      totalAssets,
    ]
  );

  // Writes run one at a time, then the screen is refreshed from the database.
  const push = (write: () => PromiseLike<{ error: unknown }>) => {
    queue.current = queue.current.then(async () => {
      let failed = true;
      try { failed = Boolean((await write()).error); } catch {}
      await reload();
      if (failed) showToast('Perubahan tidak tersimpan', 'expense');
    });
  };
  const key = () => crypto.randomUUID();
  const catId = (t: { type: TransactionType; category: string }) => stateRef.current.categories[t.type === 'income' ? 'income' : 'expense'].find((c) => c.name === t.category)?.id;
  const find = (id: string) => stateRef.current.transactions.find((t) => t.id === id);
  const money = (t: Parameters<typeof addTransaction>[0]) => ({ p_amount: Math.round(t.amount), p_date: t.date || getCurrentIsoDate(), p_note: t.note?.trim() || (t.title !== t.category ? t.title : '') || null });
  const create = (t: Parameters<typeof addTransaction>[0]) => t.type === 'transfer'
    ? db.rpc('create_transfer', { p_from: t.walletId, p_to: t.toWalletId, p_key: key(), ...money(t) })
    : db.rpc('create_entry', { p_type: t.type, p_wallet: t.walletId, p_category: catId(t), p_key: key(), ...money(t) });
  const cancel = (kind: string, id: string) => db.rpc('cancel_entry', { p_kind: kind, p_id: id });
  const move = (target: 'saving' | 'emergency', id: string, out: boolean, amount: number, wallet?: string, note?: string) =>
    db.rpc('move_allocation', { p_target: target, p_target_id: id, p_direction: out ? 'withdraw' : 'allocate', p_amount: amount, p_date: getCurrentIsoDate(), p_key: key(), p_wallet: wallet || null, p_note: note?.trim() || null });
  const me = async () => (await db.auth.getSession()).data.session!.user.id;
  const unsupported = () => { showToast('Belum didukung untuk data tersimpan di server', 'expense'); return false; };

  const remote: FinanceContextValue = {
    ...value,
    addWallet: (i) => {
      const w = addWallet(i);
      push(() => db.from('wallets').insert({ id: w.id, name: w.name, type: w.type, account_last4: w.lastDigits.length === 4 ? w.lastDigits : null, initial_balance: w.balance }));
      return w;
    },
    updateWallet: (id, patch) => {
      const current = stateRef.current.wallets.find((w) => w.id === id)?.balance ?? 0;
      const initial = (server.current.initial.get(id) ?? 0) + Math.round(patch.balance) - current;
      updateWallet(id, patch);
      const last = patch.lastDigits.replace(/\D/g, '');
      push(() => db.from('wallets').update({ name: patch.name.trim(), type: patch.type, account_last4: last.length === 4 ? last : null, initial_balance: initial }).eq('id', id));
    },
    deleteWallet: (id) => { push(() => db.from('wallets').update({ archived_at: new Date().toISOString() }).eq('id', id)); return deleteWallet(id); },
    addTransaction: (t) => { const local = addTransaction(t); push(() => create(t)); return local; },
    updateTransaction: (id, t) => {
      const old = find(id);
      if (!old) return false;
      updateTransaction(id, t);
      if (old.type !== t.type) { push(() => create(t)); push(() => cancel(old.type === 'transfer' ? 'transfer' : 'transaction', id)); }
      else if (t.type === 'transfer') push(() => db.rpc('update_transfer', { p_id: id, p_from: t.walletId, p_to: t.toWalletId, ...money(t) }));
      else push(() => db.rpc('update_entry', { p_id: id, p_wallet: t.walletId, p_category: catId(t), ...money(t) }));
      return true;
    },
    deleteTransaction: (id) => {
      const old = find(id);
      if (!old) return false;
      deleteTransaction(id);
      push(() => cancel(old.type === 'transfer' ? 'transfer' : 'transaction', id));
      return true;
    },
    addSavingsTarget: (name, target, saved = 0, wallet) => {
      const ok = addSavingsTarget(name, target, saved, wallet);
      if (ok) push(async () => {
        const goal = await db.from('savings_goals').insert({ kind: 'saving', name: name.trim(), target_amount: Math.round(target) }).select('id').single();
        return goal.error || saved <= 0 ? goal : move('saving', goal.data.id, false, Math.round(saved), wallet);
      });
      return ok;
    },
    adjustSavingsTarget: (id, amount, kind, note, wallet) => {
      const goal = stateRef.current.savingsTargets.find((t) => t.id === id);
      const out = kind === 'withdraw';
      const applied = out ? Math.min(Math.round(amount), goal?.saved ?? 0) : Math.round(amount);
      const ok = adjustSavingsTarget(id, amount, kind, note, wallet);
      if (ok) push(() => move('saving', id, out, applied, wallet, note));
      return ok;
    },
    deleteSavingsTarget: (id) => { deleteSavingsTarget(id); push(() => db.from('savings_goals').update({ archived_at: new Date().toISOString() }).eq('id', id)); },
    adjustEmergencyFund: (amount, kind, note, wallet) => {
      const out = kind === 'claim';
      const applied = out ? Math.min(Math.round(amount), stateRef.current.emergencyFund.balance) : Math.round(amount);
      const ok = adjustEmergencyFund(amount, kind, note, wallet);
      if (ok) push(() => move('emergency', server.current.fundId, out, applied, wallet, note));
      return ok;
    },
    updateEmergencyTarget: (base, months) => {
      updateEmergencyTarget(base, months);
      const m = Math.max(1, Math.min(24, Math.round(months)));
      push(() => db.from('emergency_funds').update({ months_target: m, target_override: Math.max(100_000, Math.round(base)) * m }).eq('id', server.current.fundId));
    },
    addCategory: (type, name, icon) => { if (!name.trim()) return; addCategory(type, name, icon); push(() => db.from('categories').insert({ type, name: name.trim(), icon })); },
    updateCategory: (type, id, name, icon) => { if (!name.trim()) return; updateCategory(type, id, name, icon); push(() => db.from('categories').update({ name: name.trim(), icon }).eq('id', id)); },
    deleteCategory: (type, id) => { deleteCategory(type, id); push(() => db.from('categories').update({ archived_at: new Date().toISOString() }).eq('id', id)); },
    updateProfile: (name, photo) => { if (!name.trim()) return; updateProfile(name, photo); push(async () => db.from('profiles').update({ full_name: name.trim(), avatar_url: photo }).eq('id', await me())); },
    importBackupJson: unsupported,
    resetDemoData: () => { unsupported(); },
  };

  return <FinanceContext.Provider value={remote}>{hydrated ? children : <p className="p-8 text-center text-sm">Memuat…</p>}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}

import {
  CaretLeft,
  CaretRight,
  CreditCard,
  DownloadSimple,
  PencilSimple,
  Plus,
  Receipt,
  SlidersHorizontal,
  Trash,
} from '@phosphor-icons/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { useVault } from '../context/VaultContext';
import {
  formatCurrency,
  formatThaiDate,
  formatThaiMonthYear,
  getCurrentYearMonth,
  getTodayDateString,
  TRANSACTION_CATEGORY_META,
} from '../lib/format';
import { useHotkeyN } from '../lib/useHotkeyN';
import { monthlyBudgetSchema, transactionFormSchema, validateWithSchema } from '../schemas';
import type {
  TransactionCategory,
  TransactionItem,
  TransactionType,
} from '../types/vault';

interface LedgerViewProps {
  autoOpenNew?: boolean;
  onConsumedAutoOpen?: () => void;
}

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + deltaMonths, 1);
  const ny = d.getFullYear();
  const nm = String(d.getMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  autoOpenNew,
  onConsumedAutoOpen,
}) => {
  const { data, saveTransaction, deleteTransaction, updatePreferences, exportLedgerCsv, showToast } =
    useVault();

  const [selectedYm, setSelectedYm] = useState<string>(() => getCurrentYearMonth());
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [cardFilter, setCardFilter] = useState<string>('all'); // 'all' | 'cash_only' | cardId

  // Inline Quick-Entry Bar (Desktop & Web fast keyboard entry!)
  const [quickType, setQuickType] = useState<TransactionType>('expense');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickCategory, setQuickCategory] = useState<TransactionCategory>('food');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDate, setQuickDate] = useState(() => getTodayDateString());
  const [quickCardId, setQuickCardId] = useState('');
  const quickAmountRef = useRef<HTMLInputElement | null>(null);

  // Add / Edit Transaction Modal
  const [modalOpen, setModalOpen] = useState<boolean>(() => Boolean(autoOpenNew));
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<TransactionCategory>('food');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => getTodayDateString());
  const [cardId, setCardId] = useState('');
  const [note, setNote] = useState('');

  // Budget Edit Modal
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(data.preferences.monthlyBudget));

  const openCreateModal = useCallback((initialType: TransactionType = 'expense') => {
    setEditingTx(null);
    setTxType(initialType);
    setAmount('');
    setCategory(initialType === 'expense' ? 'food' : 'salary');
    setTitle('');
    setDate(getTodayDateString());
    setCardId('');
    setNote('');
    setModalOpen(true);
  }, []);

  // Pressing N focuses inline amount input on desktop, or opens modal on mobile
  const handleHotkeyN = useCallback(() => {
    if (window.innerWidth >= 768 && quickAmountRef.current) {
      quickAmountRef.current.focus();
    } else {
      openCreateModal('expense');
    }
  }, [openCreateModal]);

  useHotkeyN(!modalOpen && !budgetModalOpen, handleHotkeyN);

  useEffect(() => {
    if (autoOpenNew) {
      onConsumedAutoOpen?.();
    }
  }, [autoOpenNew, onConsumedAutoOpen]);

  const openEditModal = (tx: TransactionItem) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setTitle(tx.title);
    setDate(tx.date);
    setCardId(tx.cardId || '');
    setNote(tx.note || '');
    setModalOpen(true);
  };

  const handleQuickTypeSwitch = (nextType: TransactionType) => {
    setQuickType(nextType);
    const catType = TRANSACTION_CATEGORY_META[quickCategory]?.type;
    if (catType !== 'both' && catType !== nextType) {
      setQuickCategory(nextType === 'expense' ? 'food' : 'salary');
    }
  };

  const handleQuickInlineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWithSchema(transactionFormSchema, {
      type: quickType,
      amount: quickAmount.trim() === '' ? Number.NaN : Number(quickAmount),
      category: quickCategory,
      title: quickTitle,
      date: quickDate,
      cardId: quickType === 'expense' && quickCardId ? quickCardId : undefined,
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }

    const fallbackTitle = TRANSACTION_CATEGORY_META[quickCategory]?.label || 'รายการทั่วไป';
    saveTransaction({
      ...validation.data,
      title: validation.data.title || fallbackTitle,
    });
    setQuickAmount('');
    setQuickTitle('');
    setSelectedYm(quickDate.slice(0, 7));
    quickAmountRef.current?.focus();
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    setTxType(nextType);
    const currentCatType = TRANSACTION_CATEGORY_META[category]?.type;
    if (currentCatType !== 'both' && currentCatType !== nextType) {
      setCategory(nextType === 'expense' ? 'food' : 'salary');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWithSchema(transactionFormSchema, {
      type: txType,
      amount: amount.trim() === '' ? Number.NaN : Number(amount),
      category,
      title,
      date,
      cardId: txType === 'expense' && cardId ? cardId : undefined,
      note: note || undefined,
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }

    const fallbackTitle = TRANSACTION_CATEGORY_META[category]?.label || 'รายการทั่วไป';
    saveTransaction({
      id: editingTx?.id,
      ...validation.data,
      title: validation.data.title || fallbackTitle,
    });
    setModalOpen(false);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWithSchema(monthlyBudgetSchema, {
      monthlyBudget: budgetInput.trim() === '' ? Number.NaN : Number(budgetInput),
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }
    updatePreferences({ monthlyBudget: validation.data.monthlyBudget });
    setBudgetModalOpen(false);
  };

  const handleDownloadCsv = () => {
    const csv = exportLedgerCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kura-ledger-${selectedYm}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const monthTransactions = useMemo(() => {
    return data.transactions
      .filter((tx) => tx.date.startsWith(selectedYm))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [data.transactions, selectedYm]);

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    const expenseByCat: Partial<Record<TransactionCategory, number>> = {};

    for (const tx of monthTransactions) {
      if (tx.type === 'income') {
        income += tx.amount;
      } else {
        expense += tx.amount;
        expenseByCat[tx.category] = (expenseByCat[tx.category] || 0) + tx.amount;
      }
    }

    const breakdown = (Object.entries(expenseByCat) as Array<[TransactionCategory, number]>)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => ({
        category: cat,
        label: TRANSACTION_CATEGORY_META[cat].label,
        amount: val,
        pct: expense > 0 ? Math.round((val / expense) * 100) : 0,
      }));

    const budget = data.preferences.monthlyBudget || 0;
    const budgetPct = budget > 0 ? Math.min(100, Math.round((expense / budget) * 100)) : 0;

    return {
      income,
      expense,
      balance: income - expense,
      budget,
      budgetPct,
      overBudget: budget > 0 && expense > budget,
      breakdown,
    };
  }, [monthTransactions, data.preferences.monthlyBudget]);

  const cardMap = useMemo(() => {
    const map = new Map<string, (typeof data.cards)[number]>();
    for (const c of data.cards) map.set(c.id, c);
    return map;
  }, [data.cards]);

  const activeCards = useMemo(() => data.cards.filter((c) => c.active), [data.cards]);

  const selectedCardSummary = useMemo(() => {
    if (cardFilter === 'all' || cardFilter === 'cash_only') return null;
    const card = cardMap.get(cardFilter);
    if (!card) return null;
    const spent = monthTransactions
      .filter((t) => t.type === 'expense' && t.cardId === card.id)
      .reduce((sum, t) => sum + t.amount, 0);
    const limit = card.creditLimit || 0;
    const remaining = limit > 0 ? Math.max(0, limit - spent) : null;
    return { card, spent, limit, remaining };
  }, [cardFilter, cardMap, monthTransactions]);

  const visibleTransactions = useMemo(() => {
    return monthTransactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (cardFilter === 'cash_only' && t.cardId) return false;
      if (cardFilter !== 'all' && cardFilter !== 'cash_only' && t.cardId !== cardFilter) {
        return false;
      }
      return true;
    });
  }, [monthTransactions, typeFilter, cardFilter]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ date: string; items: TransactionItem[]; netDay: number }> = [];
    const map = new Map<string, TransactionItem[]>();
    for (const tx of visibleTransactions) {
      const list = map.get(tx.date) || [];
      list.push(tx);
      map.set(tx.date, list);
    }
    for (const [dt, items] of map.entries()) {
      const netDay = items.reduce(
        (sum, t) => (t.type === 'income' ? sum + t.amount : sum - t.amount),
        0
      );
      groups.push({ date: dt, items, netDay });
    }
    return groups;
  }, [visibleTransactions]);

  const quickCategories = useMemo(() => {
    return (Object.keys(TRANSACTION_CATEGORY_META) as TransactionCategory[]).filter((cat) => {
      const meta = TRANSACTION_CATEGORY_META[cat];
      return meta.type === quickType || meta.type === 'both';
    });
  }, [quickType]);

  const availableCategories = useMemo(() => {
    return (Object.keys(TRANSACTION_CATEGORY_META) as TransactionCategory[]).filter((cat) => {
      const meta = TRANSACTION_CATEGORY_META[cat];
      return meta.type === txType || meta.type === 'both';
    });
  }, [txType]);

  return (
    <div className="space-y-5 animate-kura-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
            Simple Cashflow Ledger
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">รายรับ - รายจ่าย</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal('expense')}
            className="md:hidden kura-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            จดรายจ่าย
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('income')}
            className="md:hidden kura-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            จดรายรับ
          </button>
          {data.transactions.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadCsv}
              title="ส่งออกไฟล์ CSV"
              className="kura-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <DownloadSimple size={15} weight="bold" />
              ส่งออก CSV
            </button>
          )}
        </div>
      </div>

      {/* Desktop Inline Quick-Entry Bar (Type -> Enter rapid logging!) */}
      <form
        onSubmit={handleQuickInlineSubmit}
        className="hidden md:block kura-card p-3.5 bg-[var(--bg-subtle)] space-y-2"
      >
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>
            จดด่วนด้วยคีย์บอร์ด — กด <kbd className="kura-kbd">N</kbd> เพื่อโฟกัสช่องเงิน พิมพ์แล้วกด{' '}
            <kbd className="kura-kbd">Enter</kbd> บันทึกต่อได้ทันที
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleQuickTypeSwitch('expense')}
              className={`px-2.5 py-1.5 rounded-[5px] text-xs font-semibold transition-colors ${
                quickType === 'expense'
                  ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              รายจ่าย
            </button>
            <button
              type="button"
              onClick={() => handleQuickTypeSwitch('income')}
              className={`px-2.5 py-1.5 rounded-[5px] text-xs font-semibold transition-colors ${
                quickType === 'income'
                  ? 'bg-[var(--pastel-sage-bg)] text-[var(--pastel-sage-text)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              รายรับ
            </button>
          </div>

          <input
            ref={quickAmountRef}
            type="number"
            inputMode="decimal"
            step="any"
            min="0.01"
            required
            value={quickAmount}
            onChange={(e) => setQuickAmount(e.target.value)}
            placeholder="จำนวนเงิน (฿)"
            className="kura-input w-36 font-mono-num font-semibold bg-[var(--bg-surface)]"
          />

          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as TransactionCategory)}
            className="kura-input w-44 text-xs bg-[var(--bg-surface)]"
          >
            {quickCategories.map((cat) => (
              <option key={cat} value={cat}>
                {TRANSACTION_CATEGORY_META[cat].label}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="ชื่อรายการ เช่น กาแฟ, ค่าน้ำมัน, เงินเดือน..."
            className="kura-input flex-1 text-xs bg-[var(--bg-surface)]"
          />

          {quickType === 'expense' && activeCards.length > 0 && (
            <select
              value={quickCardId}
              onChange={(e) => setQuickCardId(e.target.value)}
              className="kura-input w-40 text-xs bg-[var(--bg-surface)]"
              title="เลือกช่องทางชำระเงิน"
            >
              <option value="">เงินสด / โอน</option>
              {activeCards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} •{c.last4}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            value={quickDate}
            onChange={(e) => setQuickDate(e.target.value)}
            className="kura-input w-36 font-mono-num text-xs bg-[var(--bg-surface)]"
          />

          <button
            type="submit"
            disabled={!quickAmount}
            className="kura-btn-primary px-4 py-2 text-xs shrink-0 disabled:opacity-40"
          >
            บันทึก
          </button>
        </div>
      </form>

      {/* Month Selector Bar */}
      <div className="kura-card px-4 py-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setSelectedYm((prev) => shiftYearMonth(prev, -1))}
          aria-label="เดือนก่อนหน้า"
          className="kura-btn-ghost p-1.5 inline-flex items-center gap-1 text-xs"
        >
          <CaretLeft size={15} weight="bold" />
          <span className="hidden sm:inline">ก่อนหน้า</span>
        </button>

        <div className="text-center">
          <span className="text-sm font-semibold">{formatThaiMonthYear(selectedYm)}</span>
          {selectedYm !== getCurrentYearMonth() && (
            <button
              type="button"
              onClick={() => setSelectedYm(getCurrentYearMonth())}
              className="ml-2 text-xs text-[var(--text-muted)] underline underline-offset-2"
            >
              กลับมาเดือนนี้
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSelectedYm((prev) => shiftYearMonth(prev, 1))}
          aria-label="เดือนถัดไป"
          className="kura-btn-ghost p-1.5 inline-flex items-center gap-1 text-xs"
        >
          <span className="hidden sm:inline">ถัดไป</span>
          <CaretRight size={15} weight="bold" />
        </button>
      </div>

      {/* Monthly Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">รายรับเดือนนี้</div>
          <div className="mt-1 text-2xl font-semibold font-mono-num text-[var(--pastel-sage-text)]">
            +{formatCurrency(stats.income)}
          </div>
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--text-secondary)]">รายจ่ายเดือนนี้</span>
            <button
              type="button"
              onClick={() => {
                setBudgetInput(String(data.preferences.monthlyBudget));
                setBudgetModalOpen(true);
              }}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <SlidersHorizontal size={12} weight="bold" />
              ตั้งงบ
            </button>
          </div>
          <div className="mt-1 text-2xl font-semibold font-mono-num">
            -{formatCurrency(stats.expense)}
          </div>
          {stats.budget > 0 && (
            <div className="mt-2.5 space-y-1">
              <div className="h-1.5 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${stats.budgetPct}%`,
                    backgroundColor: stats.overBudget ? 'var(--bar-rose)' : 'var(--text-primary)',
                  }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-[var(--text-muted)] font-mono-num">
                <span>ใช้ไป {stats.budgetPct}%</span>
                <span>งบ {formatCurrency(stats.budget)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">คงเหลือสุทธิ</div>
          <div
            className={`mt-1 text-2xl font-semibold font-mono-num ${
              stats.balance >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--pastel-rose-text)]'
            }`}
          >
            {formatCurrency(stats.balance, true)}
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)]">
            ทั้งหมด {monthTransactions.length} รายการในเดือนนี้
          </div>
        </div>
      </div>

      {/* Expense Breakdown & Transaction List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {stats.breakdown.length > 0 && (
          <section className="lg:col-span-4 kura-card p-5 h-fit space-y-3.5">
            <h2 className="text-sm font-semibold">สัดส่วนรายจ่ายตามหมวดหมู่</h2>
            <div className="space-y-3">
              {stats.breakdown.map((row) => (
                <div key={row.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] truncate">{row.label}</span>
                    <span className="font-mono-num font-medium">
                      {formatCurrency(row.amount)} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--text-primary)]"
                      style={{ width: `${Math.max(row.pct, 3)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section
          className={`${
            stats.breakdown.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'
          } space-y-3`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'expense', label: 'เฉพาะรายจ่าย' },
                { id: 'income', label: 'เฉพาะรายรับ' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  typeFilter === tab.id
                    ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {activeCards.length > 0 && (
              <>
                <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" />
                <select
                  value={cardFilter}
                  onChange={(e) => setCardFilter(e.target.value)}
                  aria-label="กรองตามบัตรที่ใช้จ่าย"
                  className="kura-input w-auto py-1.5 text-xs bg-[var(--bg-surface)]"
                >
                  <option value="all">ทุกช่องทางจ่าย</option>
                  <option value="cash_only">เฉพาะเงินสด / โอน</option>
                  {activeCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      บัตร {c.name} •{c.last4}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {/* Card Billing & Remaining Limit Banner when filtering by a card */}
          {selectedCardSummary && (
            <div className="kura-card p-3.5 sm:px-4 bg-[var(--bg-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <CreditCard size={16} weight="bold" className="text-[var(--pastel-slate-text)] shrink-0" />
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {selectedCardSummary.card.name} •{selectedCardSummary.card.last4}
                  </span>
                  <span className="ml-2 text-[var(--text-secondary)]">
                    ยอดรูดเดือนนี้{' '}
                    <strong className="font-mono-num text-[var(--text-primary)]">
                      {formatCurrency(selectedCardSummary.spent)}
                    </strong>
                  </span>
                </div>
              </div>
              {selectedCardSummary.remaining !== null && (
                <div className="text-xs font-mono-num">
                  <span className="text-[var(--text-muted)]">วงเงินคงเหลือ: </span>
                  <span className="font-semibold text-[var(--pastel-sage-text)]">
                    {formatCurrency(selectedCardSummary.remaining)}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {' '}
                    / {formatCurrency(selectedCardSummary.limit)}
                  </span>
                </div>
              )}
            </div>
          )}

          {groupedByDate.length === 0 ? (
            <div className="kura-card p-10 text-center space-y-3">
              <Receipt size={28} className="mx-auto text-[var(--text-muted)]" />
              <div className="text-sm font-medium">ไม่มีรายการในเดือนนี้</div>
              <p className="text-xs text-[var(--text-muted)] max-w-xs mx-auto">
                พิมพ์ยอดเงินในแถบจดด่วนด้านบนแล้วกด Enter เพื่อเริ่มบันทึกได้เลย
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {groupedByDate.map((group) => (
                <div key={group.date} className="kura-card overflow-hidden">
                  <div className="px-4 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-secondary)]">
                      {formatThaiDate(group.date)}
                    </span>
                    <span className="font-mono-num text-[var(--text-muted)]">
                      สุทธิวัน {formatCurrency(group.netDay, true)}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)]">
                    {group.items.map((tx) => (
                      <div
                        key={tx.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium truncate">{tx.title}</span>
                            <span className="kura-badge kura-badge-neutral">
                              {TRANSACTION_CATEGORY_META[tx.category]?.label}
                            </span>
                            {tx.cardId && cardMap.get(tx.cardId) && (
                              <span className="kura-badge kura-badge-info">
                                <CreditCard size={11} weight="bold" />
                                {cardMap.get(tx.cardId)!.name} •{cardMap.get(tx.cardId)!.last4}
                              </span>
                            )}
                          </div>
                          {tx.note && (
                            <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                              {tx.note}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-sm font-mono-num font-semibold ${
                              tx.type === 'income'
                                ? 'text-[var(--pastel-sage-text)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : '-'}
                            {formatCurrency(tx.amount)}
                          </span>

                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            aria-label={`แก้ไข ${tx.title}`}
                            className="kura-btn-ghost p-1.5"
                          >
                            <PencilSimple size={14} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransaction(tx.id)}
                            aria-label={`ลบ ${tx.title}`}
                            className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                          >
                            <Trash size={14} weight="bold" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add / Edit Transaction Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTx ? 'แก้ไขรายการรับ-จ่าย' : 'บันทึกรายรับ-รายจ่ายด่วน'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                txType === 'expense'
                  ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              รายจ่าย (Expense)
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                txType === 'income'
                  ? 'bg-[var(--pastel-sage-bg)] text-[var(--pastel-sage-text)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              รายรับ (Income)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                จำนวนเงิน (บาท) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                required
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="kura-input font-mono-num text-lg font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                วันที่ *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="kura-input font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              เลือกหมวดหมู่
            </label>
            <div className="flex flex-wrap gap-1.5">
              {availableCategories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {TRANSACTION_CATEGORY_META[cat].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              ชื่อรายการ (เว้นว่างเพื่อใช้ชื่อหมวดหมู่ได้)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`เช่น ${
                txType === 'expense' ? 'กาแฟเช้า, ค่าไฟ, เติมน้ำมัน' : 'เงินเดือน, ค่าจ้างโปรเจค'
              }`}
              className="kura-input"
            />
          </div>

          {txType === 'expense' && activeCards.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ช่องทางชำระเงิน (ถ้าจ่ายผ่านบัตรจะคำนวณวงเงินคงเหลือให้อัตโนมัติ)
              </label>
              <select
                value={cardId}
                onChange={(e) => setCardId(e.target.value)}
                className="kura-input"
              >
                <option value="">เงินสด / โอนผ่านบัญชีธนาคาร</option>
                {activeCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} •{c.last4}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              หมายเหตุเพิ่มเติม (ถ้ามี)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="บันทึกรายละเอียดสั้นๆ..."
              className="kura-input"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              {editingTx ? 'บันทึกการแก้ไข' : 'บันทึกรายการ'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Monthly Budget Modal */}
      <Modal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        title="ตั้งงบรายจ่ายรายเดือน"
        subtitle="ช่วยเตือนเมื่อยอดใช้จ่ายใกล้เต็มงบที่ตั้งไว้"
        maxWidthClass="sm:max-w-sm"
      >
        <form onSubmit={handleSaveBudget} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              งบรายจ่ายต่อเดือน (บาท)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="500"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="kura-input font-mono-num text-base font-semibold"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBudgetModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-4 py-2 text-xs">
              บันทึกงบประมาณ
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

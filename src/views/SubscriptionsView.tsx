import {
  CalendarCheck,
  CaretLeft,
  CaretRight,
  CheckCircle,
  PencilSimple,
  Plus,
  Repeat,
  Trash,
} from '@phosphor-icons/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { ViewModeToggle } from '../components/ui/ViewModeToggle';
import { useVault } from '../context/VaultContext';
import {
  BILLING_CYCLE_META,
  formatCurrency,
  formatDueCountdown,
  formatThaiDate,
  formatThaiMonthYear,
  getCurrentYearMonth,
  getDaysUntil,
  getMonthlyEquivalent,
  getTodayDateString,
  getYearlyEquivalent,
  SUBSCRIPTION_CATEGORY_META,
} from '../lib/format';
import { useHotkeyN } from '../lib/useHotkeyN';
import { subscriptionFormSchema, validateWithSchema } from '../schemas';
import type {
  BillingCycle,
  SubscriptionCategory,
  SubscriptionItem,
  ViewMode,
} from '../types/vault';

interface SubscriptionsViewProps {
  autoOpenNew?: boolean;
  onConsumedAutoOpen?: () => void;
}

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nextDateForDayOfMonth(day: number): string {
  const safeDay = Math.min(31, Math.max(1, day));
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  const maxDaysThisMonth = new Date(year, month + 1, 0).getDate();
  const targetDayThisMonth = Math.min(safeDay, maxDaysThisMonth);

  if (now.getDate() > targetDayThisMonth) {
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  const maxDaysTarget = new Date(year, month + 1, 0).getDate();
  const finalDay = Math.min(safeDay, maxDaysTarget);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(finalDay).padStart(2, '0')}`;
}

function doesItemFallInMonth(item: SubscriptionItem, targetYm: string): boolean {
  if (!item.active || !item.nextDueDate) return false;
  const dueYm = item.nextDueDate.slice(0, 7);
  if (item.billingCycle === 'once') {
    return dueYm === targetYm;
  }
  const [ty, tm] = targetYm.split('-').map(Number);
  const [dy, dm] = dueYm.split('-').map(Number);
  const diffMonths = (ty - dy) * 12 + (tm - dm);
  if (item.billingCycle === 'monthly') {
    return diffMonths >= 0 || targetYm === getCurrentYearMonth();
  }
  if (item.billingCycle === 'quarterly') {
    return diffMonths >= 0 && diffMonths % 3 === 0;
  }
  if (item.billingCycle === 'yearly') {
    return ty >= dy && tm === dm;
  }
  return false;
}

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  autoOpenNew,
  onConsumedAutoOpen,
}) => {
  const { data, saveSubscription, deleteSubscription, markSubscriptionPaid, showToast } =
    useVault();

  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [forecastYm, setForecastYm] = useState<string>(() => getCurrentYearMonth());
  const [filter, setFilter] = useState<
    'all' | 'forecast_month' | 'due_soon' | 'monthly' | 'once' | 'inactive'
  >('all');

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState<boolean>(() => Boolean(autoOpenNew));
  const [editingItem, setEditingItem] = useState<SubscriptionItem | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SubscriptionCategory>('streaming');
  const [amount, setAmount] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [monthlyDay, setMonthlyDay] = useState<number>(() => new Date().getDate());
  const [nextDueDate, setNextDueDate] = useState(() => getTodayDateString());
  const [reminderDaysBefore, setReminderDaysBefore] = useState('7');
  const [autoPay, setAutoPay] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [cardId, setCardId] = useState('');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);

  // Pay confirmation modal
  const [payingItem, setPayingItem] = useState<SubscriptionItem | null>(null);
  const [recordExpenseOnPay, setRecordExpenseOnPay] = useState(true);

  useEffect(() => {
    if (autoOpenNew) onConsumedAutoOpen?.();
  }, [autoOpenNew, onConsumedAutoOpen]);

  const openCreateModal = useCallback(() => {
    setEditingItem(null);
    setName('');
    setCategory('streaming');
    setAmount('');
    setBillingCycle('monthly');
    const todayDay = new Date().getDate();
    setMonthlyDay(todayDay);
    setNextDueDate(getTodayDateString());
    setReminderDaysBefore('7');
    setAutoPay(false);
    setPaymentMethod('');
    setCardId('');
    setNotes('');
    setActive(true);
    setModalOpen(true);
  }, []);

  useHotkeyN(!modalOpen && !payingItem, openCreateModal);

  const openEditModal = (item: SubscriptionItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setAmount(String(item.amount));
    setBillingCycle(item.billingCycle);
    const parsedDay = Number(item.nextDueDate.split('-')[2]) || 1;
    setMonthlyDay(parsedDay);
    setNextDueDate(item.nextDueDate);
    setReminderDaysBefore(String(item.reminderDaysBefore));
    setAutoPay(Boolean(item.autoPay));
    setPaymentMethod(item.paymentMethod || '');
    setCardId(item.cardId || '');
    setNotes(item.notes || '');
    setActive(item.active);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWithSchema(subscriptionFormSchema, {
      name,
      category,
      amount: amount.trim() === '' ? Number.NaN : Number(amount),
      billingCycle,
      nextDueDate,
      reminderDaysBefore: Number(reminderDaysBefore) || 0,
      autoPay,
      paymentMethod: paymentMethod || undefined,
      cardId: cardId || undefined,
      notes: notes || undefined,
      active,
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }

    saveSubscription({
      id: editingItem?.id,
      ...validation.data,
    });
    setModalOpen(false);
  };

  const stats = useMemo(() => {
    const activeItems = data.subscriptions.filter((s) => s.active);
    let monthlyBurn = 0;
    let yearlyTotal = 0;
    let dueSoonCount = 0;
    let dueSoonTotal = 0;

    for (const s of activeItems) {
      // Exclude credit card bill reminder from fixed subscription burn rate unless desired?
      // Better: include recurring fixed fees, and show credit card in due soon clearly!
      if (s.category !== 'credit_card') {
        monthlyBurn += getMonthlyEquivalent(s.amount, s.billingCycle);
        yearlyTotal += getYearlyEquivalent(s.amount, s.billingCycle);
      }
      const days = getDaysUntil(s.nextDueDate);
      if (days <= Math.max(s.reminderDaysBefore, 14)) {
        dueSoonCount += 1;
        dueSoonTotal += s.amount;
      }
    }

    return {
      activeCount: activeItems.length,
      monthlyBurn,
      yearlyTotal,
      dueSoonCount,
      dueSoonTotal,
    };
  }, [data.subscriptions]);

  const forecastStats = useMemo(() => {
    const itemsInMonth = data.subscriptions.filter((s) => doesItemFallInMonth(s, forecastYm));
    const total = itemsInMonth.reduce((sum, s) => sum + s.amount, 0);
    const onceTotal = itemsInMonth
      .filter((s) => s.billingCycle === 'once')
      .reduce((sum, s) => sum + s.amount, 0);
    return {
      count: itemsInMonth.length,
      total,
      onceTotal,
      recurringTotal: total - onceTotal,
    };
  }, [data.subscriptions, forecastYm]);

  const filteredItems = useMemo(() => {
    return [...data.subscriptions]
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.nextDueDate.localeCompare(b.nextDueDate);
      })
      .filter((item) => {
        if (filter === 'inactive') return !item.active;
        if (!item.active) return false;
        if (filter === 'forecast_month') {
          return doesItemFallInMonth(item, forecastYm);
        }
        if (filter === 'due_soon') {
          const days = getDaysUntil(item.nextDueDate);
          return days <= Math.max(item.reminderDaysBefore, 14);
        }
        if (filter === 'monthly') return item.billingCycle === 'monthly';
        if (filter === 'once') return item.billingCycle === 'once';
        return true;
      });
  }, [data.subscriptions, filter, forecastYm]);

  return (
    <div className="space-y-5 animate-kura-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
            Subscriptions & Due Dates
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            วันครบกำหนด & บิลประจำ
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button
            type="button"
            onClick={openCreateModal}
            className="kura-btn-primary px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            เพิ่มรายการใหม่
            <kbd className="hidden lg:inline-block ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono-num">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Summary Strip + Monthly Planned Expense Forecast */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="kura-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              รวมรายจ่ายล่วงหน้า
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setForecastYm((prev) => shiftYearMonth(prev, -1))}
                aria-label="เดือนก่อนหน้า"
                className="kura-btn-ghost p-1"
              >
                <CaretLeft size={13} weight="bold" />
              </button>
              <span className="text-[11px] font-semibold whitespace-nowrap">
                {formatThaiMonthYear(forecastYm)}
              </span>
              <button
                type="button"
                onClick={() => setForecastYm((prev) => shiftYearMonth(prev, 1))}
                aria-label="เดือนถัดไป"
                className="kura-btn-ghost p-1"
              >
                <CaretRight size={13} weight="bold" />
              </button>
            </div>
          </div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold font-mono-num">
              {formatCurrency(forecastStats.total)}
            </span>
            <span className="kura-badge kura-badge-info font-mono-num">
              {forecastStats.count} รายการ
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] font-mono-num">
            บิลประจำ {formatCurrency(forecastStats.recurringTotal)} · ตั้งครั้งเดียว{' '}
            {formatCurrency(forecastStats.onceTotal)}
          </p>
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">
            ใกล้ครบกำหนด (ภายใน 14 วัน / รอบเตือน)
          </div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold font-mono-num">
              {stats.dueSoonCount} รายการ
            </span>
            {stats.dueSoonTotal > 0 && (
              <span className="kura-badge kura-badge-warning font-mono-num">
                {formatCurrency(stats.dueSoonTotal)}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            รวมประกัน บัตรเครดิต และค่าบริการที่ต้องเตรียมจ่าย
          </p>
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">
            ภาระค่าบริการคงที่เฉลี่ยต่อเดือน
          </div>
          <div className="mt-1 text-2xl font-semibold font-mono-num">
            {formatCurrency(Math.round(stats.monthlyBurn))}
            <span className="text-xs font-normal text-[var(--text-muted)]"> /เดือน</span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            ประมาณการทั้งปี {formatCurrency(Math.round(stats.yearlyTotal))} · {stats.activeCount} รายการ
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: `ทั้งหมด (${stats.activeCount})` },
            {
              id: 'forecast_month',
              label: `จ่ายเดือน${formatThaiMonthYear(forecastYm)} (${forecastStats.count})`,
            },
            { id: 'due_soon', label: `ใกล้ครบกำหนด (${stats.dueSoonCount})` },
            { id: 'monthly', label: 'รายเดือน' },
            { id: 'once', label: 'ตั้งครั้งเดียว' },
            { id: 'inactive', label: 'ปิด/จบแล้ว' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 border transition-colors ${
              filter === tab.id
                ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Empty State */}
      {filteredItems.length === 0 ? (
        <div className="kura-card p-10 text-center space-y-3">
          <CalendarCheck size={28} className="mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-medium">ไม่มีรายการในมุมมองนี้</div>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            บันทึกวันต่อประกันรถยนต์/สุขภาพ บิลเน็ตบ้าน YouTube Premium หรือวันตัดบัตรเครดิตเพื่อไม่ให้ลืมวันสำคัญ
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          {viewMode === 'table' && (
            <div className="hidden md:block kura-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 px-4 font-semibold">รายการ & หมวดหมู่</th>
                      <th className="py-2.5 px-3 font-semibold">รอบบิล</th>
                      <th className="py-2.5 px-3 font-semibold">วันครบกำหนด</th>
                      <th className="py-2.5 px-3 font-semibold">ช่องทางชำระ</th>
                      <th className="py-2.5 px-4 font-semibold text-right">ยอดเงิน</th>
                      <th className="py-2.5 px-4 font-semibold text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                    {filteredItems.map((item) => {
                      const catMeta = SUBSCRIPTION_CATEGORY_META[item.category];
                      const days = getDaysUntil(item.nextDueDate);
                      const due = formatDueCountdown(days);

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-[var(--text-primary)]">
                              {item.name}
                            </div>
                            <div className="mt-1 flex items-center gap-1.5">
                              <span className={`kura-badge kura-badge-${catMeta.badgeTone}`}>
                                {catMeta.label}
                              </span>
                              {item.autoPay && (
                                <span className="kura-badge kura-badge-neutral">ตัดอัตโนมัติ</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-[var(--text-secondary)]">
                            <span className="inline-flex items-center gap-1">
                              <Repeat size={13} weight="bold" />
                              {BILLING_CYCLE_META[item.billingCycle].label}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <div className="text-xs font-mono-num text-[var(--text-primary)]">
                              {formatThaiDate(item.nextDueDate)}
                            </div>
                            {item.active && (
                              <span className={`mt-1 kura-badge kura-badge-${due.tone}`}>
                                {due.label}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs text-[var(--text-secondary)]">
                            {item.paymentMethod || '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap">
                            {formatCurrency(item.amount)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {item.active && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayingItem(item);
                                    setRecordExpenseOnPay(true);
                                  }}
                                  className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                                  title="บันทึกจ่ายรอบนี้และเลื่อนวันครบกำหนด"
                                >
                                  <CheckCircle size={13} weight="bold" />
                                  จ่ายแล้ว
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                aria-label={`แก้ไข ${item.name}`}
                                className="kura-btn-ghost p-1.5"
                              >
                                <PencilSimple size={14} weight="bold" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSubscription(item.id)}
                                aria-label={`ลบ ${item.name}`}
                                className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                              >
                                <Trash size={14} weight="bold" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Grid View (Desktop when toggled OR always on Mobile) */}
          <div
            className={`${
              viewMode === 'table' ? 'grid md:hidden' : 'grid'
            } grid-cols-1 md:grid-cols-2 gap-3.5`}
          >
            {filteredItems.map((item) => {
              const catMeta = SUBSCRIPTION_CATEGORY_META[item.category];
              const days = getDaysUntil(item.nextDueDate);
              const due = formatDueCountdown(days);

              return (
                <article
                  key={item.id}
                  className="kura-card kura-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-semibold tracking-tight">
                          {item.name}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className={`kura-badge kura-badge-${catMeta.badgeTone}`}>
                            {catMeta.label}
                          </span>
                          {item.active && (
                            <span className={`kura-badge kura-badge-${due.tone}`}>
                              {due.label}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-semibold font-mono-num">
                          {formatCurrency(item.amount)}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {BILLING_CYCLE_META[item.billingCycle].shortLabel}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-[var(--text-secondary)] flex flex-wrap gap-x-3 gap-y-1">
                      <span>ครบกำหนด: {formatThaiDate(item.nextDueDate)}</span>
                      {item.paymentMethod && <span>· {item.paymentMethod}</span>}
                    </div>
                    {item.notes && (
                      <p className="text-xs text-[var(--text-muted)]">{item.notes}</p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between">
                    {item.active ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPayingItem(item);
                          setRecordExpenseOnPay(true);
                        }}
                        className="kura-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                      >
                        <CheckCircle size={14} weight="bold" />
                        จ่ายรอบนี้แล้ว
                      </button>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">ปิดติดตามแล้ว</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="kura-btn-ghost p-1.5"
                        aria-label={`แก้ไข ${item.name}`}
                      >
                        <PencilSimple size={15} weight="bold" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSubscription(item.id)}
                        className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                        aria-label={`ลบ ${item.name}`}
                      >
                        <Trash size={15} weight="bold" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Pay Confirmation Modal */}
      <Modal
        open={Boolean(payingItem)}
        onClose={() => setPayingItem(null)}
        title="ยืนยันการชำระรอบบิลนี้"
        subtitle={
          payingItem
            ? `${payingItem.name} · ${formatCurrency(payingItem.amount)}`
            : undefined
        }
        maxWidthClass="sm:max-w-md"
      >
        {payingItem && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {payingItem.billingCycle === 'once'
                ? 'รายการนี้เป็นแบบครบกำหนดครั้งเดียว เมื่อยืนยันแล้วจะย้ายไปสถานะปิดติดตาม'
                : `ระบบจะเลื่อนวันครบกำหนดจาก ${formatThaiDate(
                    payingItem.nextDueDate
                  )} ไปยังรอบ${BILLING_CYCLE_META[payingItem.billingCycle].label}ถัดไปให้อัตโนมัติ`}
            </p>

            {payingItem.amount > 0 && (
              <label className="flex items-start gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={recordExpenseOnPay}
                  onChange={(e) => setRecordExpenseOnPay(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong className="font-semibold text-[var(--text-primary)] block">
                    บันทึกลงหน้ารายรับ-รายจ่ายทันที ({formatCurrency(payingItem.amount)})
                  </strong>
                  <span className="text-[var(--text-muted)]">
                    ไม่ต้องไปคีย์ซ้ำในหน้าบัญชีรายจ่าย
                  </span>
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setPayingItem(null)}
                className="kura-btn-secondary px-4 py-2 text-xs"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  markSubscriptionPaid(payingItem.id, recordExpenseOnPay);
                  setPayingItem(null);
                }}
                className="kura-btn-primary px-4 py-2 text-xs"
              >
                ยืนยันชำระแล้ว
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'แก้ไขวันครบกำหนด / บิลประจำ' : 'เพิ่มวันครบกำหนด / Subscription'}
        subtitle="ติดตามบิลรายเดือน ประกันรายปี วันตัดบัตรเครดิต หรือกำหนดต่อทะเบียน"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ชื่อรายการ *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น เน็ตบ้าน, Netflix, ต่อประกันรถยนต์"
                className="kura-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                หมวดหมู่
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SubscriptionCategory)}
                className="kura-input"
              >
                {(Object.keys(SUBSCRIPTION_CATEGORY_META) as SubscriptionCategory[]).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {SUBSCRIPTION_CATEGORY_META[cat].label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ยอดเงิน (บาท) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="kura-input font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                รอบการจ่าย
              </label>
              <select
                value={billingCycle}
                onChange={(e) => {
                  const next = e.target.value as BillingCycle;
                  setBillingCycle(next);
                  if (next === 'monthly') {
                    setNextDueDate(nextDateForDayOfMonth(monthlyDay));
                  }
                }}
                className="kura-input"
              >
                {(Object.keys(BILLING_CYCLE_META) as BillingCycle[]).map((cyc) => (
                  <option key={cyc} value={cyc}>
                    {BILLING_CYCLE_META[cyc].label}
                  </option>
                ))}
              </select>
            </div>

            {billingCycle === 'monthly' ? (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  ทุกวันที่ ... ของเดือน *
                </label>
                <select
                  value={monthlyDay}
                  onChange={(e) => {
                    const day = Number(e.target.value);
                    setMonthlyDay(day);
                    setNextDueDate(nextDateForDayOfMonth(day));
                  }}
                  className="kura-input font-mono-num"
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      ทุกวันที่ {d} ของเดือน
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  {billingCycle === 'once' ? 'วันที่จ่ายล่วงหน้า *' : 'วันครบกำหนดถัดไป *'}
                </label>
                <DatePicker
                  value={nextDueDate}
                  onChange={setNextDueDate}
                  placeholder="เลือกวันครบกำหนด"
                />
              </div>
            )}
          </div>

          {data.cards.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ผูกกับบัตรเครดิต / เดบิต (จะแสดงอัตโนมัติในหน้าบัตรนั้น)
              </label>
              <select
                value={cardId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setCardId(nextId);
                  const found = data.cards.find((c) => c.id === nextId);
                  if (found) {
                    setPaymentMethod(`${found.name} •${found.last4}`);
                  }
                }}
                className="kura-input"
              >
                <option value="">— ไม่ผูกกับบัตร (โอนบัญชี / อื่นๆ) —</option>
                {data.cards
                  .filter((c) => c.active)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} •{c.last4}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ช่องทางชำระเงิน
              </label>
              <input
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                placeholder="เช่น หักบัตร KTC, โอน K PLUS"
                className="kura-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                เตือนล่วงหน้า (วัน)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                max="120"
                value={reminderDaysBefore}
                onChange={(e) => setReminderDaysBefore(e.target.value)}
                className="kura-input font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              หมายเหตุ
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="รายละเอียดเพิ่มเติม..."
              className="kura-input"
            />
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--text-secondary)]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoPay}
                onChange={(e) => setAutoPay(e.target.checked)}
              />
              ตัดเงินอัตโนมัติ (Auto-Pay)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              เปิดติดตามแจ้งเตือน
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              {editingItem ? 'บันทึกการแก้ไข' : 'เพิ่มรายการ'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

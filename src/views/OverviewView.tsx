import {
  ArrowSquareOut,
  ArrowUpRight,
  Bank,
  BookmarkSimple,
  CalendarCheck,
  Copy,
  Key,
  LockSimpleOpen,
  Plus,
  Receipt,
  ShieldCheck,
  ShieldWarning,
} from '@phosphor-icons/react';
import React, { useMemo } from 'react';
import { useVault } from '../context/VaultContext';
import { evaluatePasswordStrength } from '../lib/crypto';
import {
  ASSET_CATEGORY_META,
  formatCurrency,
  formatDueCountdown,
  formatThaiDate,
  formatThaiMonthYear,
  getCurrentYearMonth,
  getDaysUntil,
  getDomainFromUrl,
  TRANSACTION_CATEGORY_META,
} from '../lib/format';
import type { AssetCategory, NavTab } from '../types/vault';

interface OverviewViewProps {
  onNavigate: (tab: NavTab, openNewModal?: boolean) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate }) => {
  const { data, isEncrypted, copyToClipboard } = useVault();
  const currentYm = getCurrentYearMonth();

  const assetStats = useMemo(() => {
    let grossAssets = 0;
    let liabilities = 0;
    const byCategory: Record<AssetCategory, number> = {
      cash: 0,
      investment: 0,
      property: 0,
      valuables: 0,
      liability: 0,
    };

    for (const item of data.assets) {
      byCategory[item.category] += item.currentValue;
      if (item.category === 'liability') liabilities += item.currentValue;
      else grossAssets += item.currentValue;
    }

    return {
      grossAssets,
      liabilities,
      netWorth: grossAssets - liabilities,
      byCategory,
    };
  }, [data.assets]);

  const monthlyStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of data.transactions) {
      if (tx.date.startsWith(currentYm)) {
        if (tx.type === 'income') income += tx.amount;
        else expense += tx.amount;
      }
    }
    const budget = data.preferences.monthlyBudget || 0;
    const budgetPct = budget > 0 ? Math.min(100, Math.round((expense / budget) * 100)) : 0;
    return {
      income,
      expense,
      balance: income - expense,
      budget,
      budgetPct,
      overBudget: budget > 0 && expense > budget,
    };
  }, [data.transactions, currentYm, data.preferences.monthlyBudget]);

  const upcomingSubs = useMemo(() => {
    return data.subscriptions
      .filter((s) => s.active)
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
      .slice(0, 4);
  }, [data.subscriptions]);

  const weakPasswordsCount = useMemo(() => {
    return data.passwords.filter((p) => evaluatePasswordStrength(p.password).score <= 2).length;
  }, [data.passwords]);

  const pinnedPasswords = useMemo(() => {
    const pinned = data.passwords.filter((p) => p.pinned);
    return (pinned.length > 0 ? pinned : data.passwords).slice(0, 3);
  }, [data.passwords]);

  const pinnedBookmarks = useMemo(() => {
    const pinned = data.bookmarks.filter((b) => b.pinned);
    return (pinned.length > 0 ? pinned : data.bookmarks).slice(0, 4);
  }, [data.bookmarks]);

  const pinnedNotes = useMemo(() => {
    const pinned = data.notes.filter((n) => n.pinned);
    return (pinned.length > 0 ? pinned : data.notes).slice(0, 2);
  }, [data.notes]);

  const recentTransactions = useMemo(() => {
    return [...data.transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);
  }, [data.transactions]);

  const allocationOrder: AssetCategory[] = ['cash', 'investment', 'property', 'valuables'];

  return (
    <div className="space-y-6 animate-kura-enter">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
            Personal Web Workspace · {formatThaiMonthYear(currentYm)}
          </p>
          <h1 className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--text-primary)]">
            ภาพรวมข้อมูลส่วนตัว
          </h1>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('ledger', true)}
            className="kura-btn-primary px-3.5 py-2 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Plus size={14} weight="bold" />
            จดรายรับ-จ่าย
          </button>
          <button
            type="button"
            onClick={() => onNavigate('subscriptions', true)}
            className="kura-btn-secondary px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <CalendarCheck size={14} weight="bold" />
            เพิ่มวันครบกำหนด
          </button>
          <button
            type="button"
            onClick={() => onNavigate('passwords', true)}
            className="kura-btn-secondary px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Key size={14} weight="bold" />
            เก็บรหัสผ่าน
          </button>
          <button
            type="button"
            onClick={() => onNavigate('assets', true)}
            className="kura-btn-secondary px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5"
          >
            <Bank size={14} weight="bold" />
            เพิ่มทรัพย์สิน
          </button>
        </div>
      </div>

      {/* Security Notice Banner */}
      {!isEncrypted && (
        <div className="kura-card px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--bg-subtle)]">
          <div className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
            <LockSimpleOpen size={16} weight="bold" className="text-[var(--text-primary)] shrink-0" />
            <span>
              ขณะนี้เก็บข้อมูลแบบ Local บนเบราว์เซอร์ คุณสามารถเปิดการเข้ารหัส{' '}
              <strong className="font-semibold text-[var(--text-primary)]">AES-256-GCM</strong>{' '}
              ได้ในหน้าตั้งค่า (และพร้อมเชื่อม Supabase Cloud Sync ในเฟส 2)
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="kura-btn-secondary px-3 py-1.5 text-xs self-start sm:self-auto shrink-0"
          >
            ตั้งค่ารหัสล็อก
          </button>
        </div>
      )}

      {/* Top Asymmetric Bento Grid: Net Worth + Monthly Cashflow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 kura-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                มูลค่าทรัพย์สินสุทธิ (Net Worth)
              </span>
              <button
                type="button"
                onClick={() => onNavigate('assets')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                ตารางทรัพย์สิน
                <ArrowUpRight size={13} weight="bold" />
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <div className="text-3xl sm:text-4xl font-semibold font-mono-num tracking-tight">
                {formatCurrency(assetStats.netWorth)}
              </div>
              <span className="kura-badge kura-badge-positive">
                ทรัพย์สินรวม {formatCurrency(assetStats.grossAssets)}
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {assetStats.grossAssets > 0 ? (
              <>
                <div className="h-2.5 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden flex gap-0.5">
                  {allocationOrder.map((cat) => {
                    const val = assetStats.byCategory[cat];
                    if (val <= 0) return null;
                    const pct = (val / assetStats.grossAssets) * 100;
                    return (
                      <div
                        key={cat}
                        style={{
                          width: `${Math.max(pct, 2)}%`,
                          backgroundColor: ASSET_CATEGORY_META[cat].barColor,
                        }}
                      />
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {allocationOrder.map((cat) => {
                    const val = assetStats.byCategory[cat];
                    const pct =
                      assetStats.grossAssets > 0
                        ? Math.round((val / assetStats.grossAssets) * 100)
                        : 0;
                    return (
                      <div key={cat} className="text-xs">
                        <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: ASSET_CATEGORY_META[cat].barColor }}
                          />
                          <span className="truncate">{ASSET_CATEGORY_META[cat].shortLabel}</span>
                        </div>
                        <div className="mt-0.5 font-mono-num font-medium text-[var(--text-primary)]">
                          {pct}% · {formatCurrency(val)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="text-xs text-[var(--text-muted)] py-2">
                ยังไม่มีรายการทรัพย์สิน เริ่มต้นเพิ่มเงินฝากหรือพอร์ตลงทุนเพื่อคำนวณ Net Worth
              </div>
            )}

            {assetStats.liabilities > 0 && (
              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">หักหนี้สิน / ยอดค้างชำระ</span>
                <span className="font-mono-num font-medium text-[var(--pastel-rose-text)]">
                  -{formatCurrency(assetStats.liabilities)}
                </span>
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 kura-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                สรุปรายรับ-จ่ายเดือนนี้
              </span>
              <button
                type="button"
                onClick={() => onNavigate('ledger')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                ดูบัญชี
                <ArrowUpRight size={13} weight="bold" />
              </button>
            </div>

            <div className="mt-2">
              <div className="text-2xl sm:text-3xl font-semibold font-mono-num tracking-tight">
                {formatCurrency(monthlyStats.balance, true)}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">กระแสเงินสดคงเหลือสุทธิ</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-secondary)]">รายรับรวม</div>
                <div className="mt-0.5 text-sm font-semibold font-mono-num text-[var(--pastel-sage-text)]">
                  +{formatCurrency(monthlyStats.income)}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                <div className="text-[11px] text-[var(--text-secondary)]">รายจ่ายรวม</div>
                <div className="mt-0.5 text-sm font-semibold font-mono-num text-[var(--text-primary)]">
                  -{formatCurrency(monthlyStats.expense)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--border-hairline)]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--text-secondary)]">งบรายจ่ายรายเดือน</span>
              <span className="font-mono-num font-medium">
                {formatCurrency(monthlyStats.expense)} / {formatCurrency(monthlyStats.budget)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${monthlyStats.budgetPct}%`,
                  backgroundColor: monthlyStats.overBudget
                    ? 'var(--bar-rose)'
                    : monthlyStats.budgetPct > 80
                    ? 'var(--bar-ochre)'
                    : 'var(--text-primary)',
                }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Middle Row: Upcoming Due Dates & Pinned Bookmarks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 kura-card p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                วันครบกำหนด & บิลที่กำลังจะมาถึง
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                ประกัน บัตรเครดิต เน็ตบ้าน และ Subscription ที่ต้องเตรียมจ่าย
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              ดูทั้งหมด
              <ArrowUpRight size={13} weight="bold" />
            </button>
          </div>

          {upcomingSubs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              ยังไม่มีรายการวันครบกำหนดที่กำลังติดตาม
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
              {upcomingSubs.map((sub) => {
                const days = getDaysUntil(sub.nextDueDate);
                const due = formatDueCountdown(days);
                return (
                  <div
                    key={sub.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{sub.name}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="font-mono-num">{formatThaiDate(sub.nextDueDate)}</span>
                        <span className={`kura-badge kura-badge-${due.tone}`}>{due.label}</span>
                      </div>
                    </div>
                    <div className="text-sm font-mono-num font-semibold shrink-0">
                      {formatCurrency(sub.amount)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 kura-card p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                ลิงก์สำคัญที่ปักหมุด
              </h2>
              <p className="text-xs text-[var(--text-muted)]">คลิกเปิดเว็บที่ใช้บ่อยได้ทันที</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              คลังลิงก์ & เอกสาร
              <ArrowUpRight size={13} weight="bold" />
            </button>
          </div>

          {pinnedBookmarks.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              ยังไม่มีบุ๊กมาร์กที่บันทึกไว้
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {pinnedBookmarks.map((bm) => (
                <a
                  key={bm.id}
                  href={bm.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2 hover:border-[var(--border-strong)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BookmarkSimple
                      size={15}
                      weight="bold"
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{bm.title}</div>
                      <div className="text-[11px] font-mono-num text-[var(--text-muted)] truncate">
                        {getDomainFromUrl(bm.url)}
                      </div>
                    </div>
                  </div>
                  <ArrowSquareOut size={14} weight="bold" className="text-[var(--text-muted)] shrink-0" />
                </a>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Bento Grid: Quick Copy Vault + Recent Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 kura-card p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                รหัสผ่าน & ข้อมูลด่วนที่ปักหมุด
              </h2>
              <p className="text-xs text-[var(--text-muted)]">กดคัดลอกไปใช้งานได้ทันทีในคลิกเดียว</p>
            </div>

            {weakPasswordsCount > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('passwords')}
                className="kura-badge kura-badge-warning cursor-pointer"
              >
                <ShieldWarning size={13} weight="bold" />
                ควรปรับปรุง {weakPasswordsCount} รหัส
              </button>
            ) : (
              <span className="kura-badge kura-badge-positive">
                <ShieldCheck size={13} weight="bold" />
                รหัสแข็งแรงดี
              </span>
            )}
          </div>

          <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
            {pinnedPasswords.length === 0 ? (
              <div className="py-5 text-center text-xs text-[var(--text-muted)]">
                ยังไม่มีรหัสผ่านที่บันทึกไว้
              </div>
            ) : (
              pinnedPasswords.map((pw) => (
                <div key={pw.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{pw.title}</div>
                    <div className="text-xs text-[var(--text-secondary)] font-mono-num truncate">
                      {pw.username}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void copyToClipboard(pw.username, `ชื่อผู้ใช้ ${pw.title}`)}
                      className="kura-btn-ghost px-2 py-1 text-xs"
                    >
                      User
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyToClipboard(pw.password, `รหัสผ่าน ${pw.title}`, true)}
                      className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                    >
                      <Copy size={13} weight="bold" />
                      รหัสผ่าน
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {pinnedNotes.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pinnedNotes.map((nt) => (
                <div
                  key={nt.id}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{nt.title}</div>
                    <div className="text-xs font-mono-num text-[var(--text-secondary)] truncate mt-0.5">
                      {nt.isSensitive ? '••••••••••' : nt.quickCopyValue || nt.content}
                    </div>
                  </div>
                  {nt.quickCopyValue && (
                    <button
                      type="button"
                      onClick={() =>
                        void copyToClipboard(nt.quickCopyValue!, nt.title, nt.isSensitive)
                      }
                      aria-label={`คัดลอก ${nt.title}`}
                      className="kura-btn-secondary h-7 w-7 flex items-center justify-center shrink-0"
                    >
                      <Copy size={13} weight="bold" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 kura-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  รายการรับ-จ่ายล่าสุด
                </h2>
                <p className="text-xs text-[var(--text-muted)]">ความเคลื่อนไหวทางการเงินล่าสุด</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ledger', true)}
                className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
              >
                <Plus size={12} weight="bold" />
                จดเพิ่ม
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Receipt size={24} className="mx-auto text-[var(--text-muted)]" />
                <p className="text-xs text-[var(--text-muted)]">ยังไม่มีรายการบันทึกรายรับ-รายจ่าย</p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                {recentTransactions.map((tx) => (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{tx.title}</div>
                      <div className="text-xs text-[var(--text-muted)] flex items-center gap-2">
                        <span>{TRANSACTION_CATEGORY_META[tx.category]?.label}</span>
                        <span>·</span>
                        <span>{formatThaiDate(tx.date)}</span>
                      </div>
                    </div>
                    <div
                      className={`text-sm font-mono-num font-semibold shrink-0 ${
                        tx.type === 'income'
                          ? 'text-[var(--pastel-sage-text)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 mt-3 border-t border-[var(--border-hairline)] flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              ดูประวัติและสรุปหมวดหมู่ทั้งหมด
              <ArrowUpRight size={13} weight="bold" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

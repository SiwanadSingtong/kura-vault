import {
  Bank,
  BookmarkSimple,
  CalendarCheck,
  GearSix,
  Key,
  LockKey,
  LockSimpleOpen,
  MagnifyingGlass,
  Moon,
  Receipt,
  SquaresFour,
  Sun,
} from '@phosphor-icons/react';
import React, { useMemo } from 'react';
import { useVault } from '../../context/VaultContext';
import { formatCompactCurrency, formatCurrency, getDaysUntil } from '../../lib/format';
import type { NavTab } from '../../types/vault';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSearch: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onOpenSearch,
  children,
}) => {
  const { data, theme, toggleTheme, isEncrypted, lockVault } = useVault();

  const netWorth = useMemo(() => {
    return data.assets.reduce((acc, item) => {
      return item.category === 'liability' ? acc - item.currentValue : acc + item.currentValue;
    }, 0);
  }, [data.assets]);

  const urgentDueCount = useMemo(() => {
    return data.subscriptions.filter(
      (s) => s.active && getDaysUntil(s.nextDueDate) <= Math.max(s.reminderDaysBefore, 7)
    ).length;
  }, [data.subscriptions]);

  const libraryTotalCount =
    data.bookmarks.length + data.documents.length + data.notes.length;

  const navItems: Array<{
    id: NavTab;
    label: string;
    shortLabel: string;
    hotkey: string;
    icon: React.ElementType;
    count?: number;
    urgent?: boolean;
  }> = [
    {
      id: 'overview',
      label: 'ภาพรวมทั้งหมด',
      shortLabel: 'ภาพรวม',
      hotkey: '1',
      icon: SquaresFour,
    },
    {
      id: 'passwords',
      label: 'รหัสผ่าน & บัญชี',
      shortLabel: 'รหัส',
      hotkey: '2',
      icon: Key,
      count: data.passwords.length,
    },
    {
      id: 'assets',
      label: 'รายการทรัพย์สิน',
      shortLabel: 'ทรัพย์สิน',
      hotkey: '3',
      icon: Bank,
      count: data.assets.length,
    },
    {
      id: 'ledger',
      label: 'รายรับ - รายจ่าย',
      shortLabel: 'รับ-จ่าย',
      hotkey: '4',
      icon: Receipt,
      count: data.transactions.length,
    },
    {
      id: 'subscriptions',
      label: 'วันครบกำหนด & บิล',
      shortLabel: 'ครบกำหนด',
      hotkey: '5',
      icon: CalendarCheck,
      count: urgentDueCount > 0 ? urgentDueCount : data.subscriptions.filter((s) => s.active).length,
      urgent: urgentDueCount > 0,
    },
    {
      id: 'library',
      label: 'ลิงก์ & เอกสาร',
      shortLabel: 'คลังข้อมูล',
      hotkey: '6',
      icon: BookmarkSimple,
      count: libraryTotalCount,
    },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] sticky top-0 h-[100dvh]">
        {/* Brand Header */}
        <div className="px-5 pt-6 pb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="h-8 w-8 rounded-[7px] bg-[var(--text-primary)] text-[var(--text-inverse)] flex items-center justify-center font-editorial text-lg leading-none">
              K
            </div>
            <div>
              <div className="font-editorial text-2xl leading-none tracking-tight">KURA</div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)] mt-0.5">
                Web Vault
              </div>
            </div>
          </button>

          <span
            className={`kura-badge ${
              isEncrypted ? 'kura-badge-positive' : 'kura-badge-neutral'
            }`}
            title={isEncrypted ? 'เข้ารหัส AES-256 เปิดอยู่' : 'เก็บข้อมูลบนเบราว์เซอร์ (Local)'}
          >
            {isEncrypted ? (
              <>
                <LockKey size={11} weight="bold" />
                AES-256
              </>
            ) : (
              <>
                <LockSimpleOpen size={11} weight="bold" />
                Local
              </>
            )}
          </span>
        </div>

        {/* Search Trigger */}
        <div className="px-4 mb-3">
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full flex items-center justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <MagnifyingGlass size={14} weight="bold" />
              ค้นหาทั้งคลัง...
            </span>
            <kbd className="kura-kbd">Ctrl K</kbd>
          </button>
        </div>

        {/* Primary Navigation */}
        <nav className="flex-1 px-3 py-1 space-y-0.5 overflow-y-auto" aria-label="เมนูหลัก">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={`${item.label} (Alt + ${item.hotkey})`}
                className={`w-full flex items-center justify-between rounded-md px-3 py-2 text-[13.5px] transition-colors ${
                  active
                    ? 'bg-[var(--bg-active)] font-semibold text-[var(--text-primary)]'
                    : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon size={17} weight={active ? 'fill' : 'regular'} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`font-mono-num text-[11px] shrink-0 ${
                      item.urgent
                        ? 'kura-badge kura-badge-warning px-1.5 py-0 text-[10px]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Summary & Controls */}
        <div className="p-4 border-t border-[var(--border-hairline)] space-y-3">
          <button
            type="button"
            onClick={() => onSelectTab('assets')}
            className="w-full text-left rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 hover:border-[var(--border-strong)] transition-colors"
          >
            <div className="text-[11px] text-[var(--text-secondary)]">มูลค่าทรัพย์สินสุทธิ</div>
            <div className="mt-0.5 text-base font-semibold font-mono-num tracking-tight">
              {formatCurrency(netWorth)}
            </div>
          </button>

          <div className="flex items-center justify-between px-1 text-[10.5px] text-[var(--text-muted)]">
            <span>สลับหน้า <kbd className="kura-kbd">Alt+1..6</kbd></span>
            <span>เพิ่มใหม่ <kbd className="kura-kbd">N</kbd></span>
          </div>

          <div className="flex items-center justify-between gap-1 pt-1 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className={`flex-1 inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'settings'
                  ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <GearSix size={15} weight={activeTab === 'settings' ? 'fill' : 'bold'} />
              ตั้งค่า & สำรอง
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="สลับโหมดสีสว่าง/มืด"
              title="สลับโหมดสว่าง / มืด"
              className="kura-btn-ghost p-2"
            >
              {theme === 'dark' ? (
                <Sun size={16} weight="bold" />
              ) : (
                <Moon size={16} weight="bold" />
              )}
            </button>

            <button
              type="button"
              onClick={lockVault}
              aria-label="ล็อกคลังข้อมูล"
              title="ล็อกคลังข้อมูลทันที (Ctrl+L)"
              className="kura-btn-ghost p-2"
            >
              <LockKey size={16} weight="bold" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md pt-safe">
        <div className="flex items-center justify-between h-14 px-4">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="flex items-center gap-2"
          >
            <div className="h-7 w-7 rounded-[6px] bg-[var(--text-primary)] text-[var(--text-inverse)] flex items-center justify-center font-editorial text-base leading-none">
              K
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-editorial text-xl tracking-tight">KURA</span>
              <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                {formatCompactCurrency(netWorth)}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="ค้นหาด่วน"
              className="kura-btn-ghost flex h-9 w-9 items-center justify-center"
            >
              <MagnifyingGlass size={18} weight="bold" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="สลับโหมดสว่าง/มืด"
              className="kura-btn-ghost flex h-9 w-9 items-center justify-center"
            >
              {theme === 'dark' ? (
                <Sun size={18} weight="bold" />
              ) : (
                <Moon size={18} weight="bold" />
              )}
            </button>
            {isEncrypted && (
              <button
                type="button"
                onClick={lockVault}
                aria-label="ล็อกคลังข้อมูล"
                className="kura-btn-ghost flex h-9 w-9 items-center justify-center"
              >
                <LockKey size={18} weight="bold" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              aria-label="ตั้งค่าและสำรองข้อมูล"
              className={`kura-btn-ghost flex h-9 w-9 items-center justify-center ${
                activeTab === 'settings' ? 'text-[var(--text-primary)] bg-[var(--bg-active)]' : ''
              }`}
            >
              <GearSix size={18} weight={activeTab === 'settings' ? 'fill' : 'bold'} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area (Expanded max-w-6xl for airy Desktop tables) */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10 pt-5 sm:pt-8">
          {children}
        </div>
      </main>

      {/* Mobile Responsive Bottom Navigation */}
      <nav
        aria-label="เมนูหลักมือถือ"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-6 h-15 px-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                  active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon size={20} weight={active ? 'fill' : 'regular'} />
                <span
                  className={`text-[10px] leading-tight truncate max-w-full px-0.5 ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.shortLabel}
                </span>
                {item.urgent && (
                  <span className="absolute top-2 right-3 h-1.5 w-1.5 rounded-full bg-[var(--bar-ochre)]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

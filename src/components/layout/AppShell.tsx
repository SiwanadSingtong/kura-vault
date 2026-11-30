'use client';

import {
  ArrowsClockwise,
  Bank,
  BookmarkSimple,
  CalendarCheck,
  CloudCheck,
  CloudWarning,
  CreditCard,
  GearSix,
  Key,
  LockKey,
  MagnifyingGlass,
  Moon,
  Receipt,
  SidebarSimple,
  SignIn,
  SignOut,
  SquaresFour,
  Sun,
} from '@phosphor-icons/react';
import React, { useMemo, useState } from 'react';
import { useVault } from '../../context/VaultContext';
import { formatCompactCurrency, formatCurrency, getDaysUntil } from '../../lib/format';
import type { NavTab } from '../../types/vault';
import { RoleGuard } from '../auth/RoleGuard';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSearch: () => void;
  children: React.ReactNode;
}

const SIDEBAR_COLLAPSE_KEY = 'kura_sidebar_collapsed_v1';

interface NavItemConfig {
  id: NavTab;
  label: string;
  shortLabel: string;
  hotkey: string;
  icon: React.ElementType;
  count?: number;
  urgent?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onOpenSearch,
  children,
}) => {
  const {
    data,
    theme,
    toggleTheme,
    isEncrypted,
    lockVault,
    authUser,
    syncStatus,
    syncError,
    syncNow,
    signOut,
    openAuthScreen,
  } = useVault();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1';
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? '1' : '0');
      return next;
    });
  };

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

  const navGroups: Array<{ groupLabel: string; items: NavItemConfig[] }> = [
    {
      groupLabel: 'ภาพรวม',
      items: [
        {
          id: 'overview',
          label: 'ภาพรวมทั้งหมด',
          shortLabel: 'ภาพรวม',
          hotkey: '1',
          icon: SquaresFour,
        },
      ],
    },
    {
      groupLabel: 'การเงิน & บัตร',
      items: [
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
          id: 'cards',
          label: 'บัตรเครดิต & เดบิต',
          shortLabel: 'บัตร',
          hotkey: '5',
          icon: CreditCard,
          count: data.cards.length,
        },
        {
          id: 'subscriptions',
          label: 'วันครบกำหนด & บิล',
          shortLabel: 'ครบกำหนด',
          hotkey: '6',
          icon: CalendarCheck,
          count:
            urgentDueCount > 0
              ? urgentDueCount
              : data.subscriptions.filter((s) => s.active).length,
          urgent: urgentDueCount > 0,
        },
      ],
    },
    {
      groupLabel: 'คลังส่วนตัว',
      items: [
        {
          id: 'passwords',
          label: 'รหัสผ่าน & บัญชี',
          shortLabel: 'รหัส',
          hotkey: '2',
          icon: Key,
          count: data.passwords.length,
        },
        {
          id: 'library',
          label: 'ลิงก์ & เอกสาร',
          shortLabel: 'คลังข้อมูล',
          hotkey: '7',
          icon: BookmarkSimple,
          count: libraryTotalCount,
        },
      ],
    },
  ];

  const flatNavItems = navGroups.flatMap((g) => g.items);

  const renderSyncBadge = () => {
    if (!authUser) {
      return (
        <button
          type="button"
          onClick={openAuthScreen}
          className="kura-badge kura-badge-neutral hover:opacity-90"
          title="คลิกเพื่อเข้าสู่ระบบและซิงก์ข้อมูลกับ Supabase"
        >
          Local
        </button>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <span className="kura-badge kura-badge-info" title="กำลังซิงก์ข้อมูลกับ Supabase">
          <ArrowsClockwise size={11} weight="bold" className="animate-spin" />
          Syncing
        </span>
      );
    }
    if (syncStatus === 'error') {
      return (
        <button
          type="button"
          onClick={() => void syncNow()}
          className="kura-badge kura-badge-danger"
          title={syncError || 'ซิงก์ไม่สำเร็จ คลิกเพื่อลองใหม่'}
        >
          <CloudWarning size={11} weight="bold" />
          Retry
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => void syncNow()}
        className="kura-badge kura-badge-positive"
        title="ซิงก์ข้อมูลกับ Supabase แล้ว (คลิกเพื่อซิงก์ทันที)"
      >
        <CloudCheck size={11} weight="bold" />
        Synced
      </button>
    );
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Collapsible Sidebar with Smooth Slide Animation */}
      <aside
        className={`hidden lg:flex lg:shrink-0 lg:flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] sticky top-0 h-[100dvh] overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
      >
        {/* Brand Header & Collapse Toggle */}
        <div
          className={`pt-5 pb-3 flex items-center ${
            collapsed ? 'flex-col gap-2 px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            title="KURA — Personal Web Vault"
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <div className="h-8 w-8 shrink-0 rounded-[7px] bg-[var(--text-primary)] text-[var(--text-inverse)] flex items-center justify-center font-editorial text-lg leading-none">
              K
            </div>
            <div
              className={`overflow-hidden transition-all duration-200 ${
                collapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'
              }`}
            >
              <div className="font-editorial text-2xl leading-none tracking-tight whitespace-nowrap">
                KURA
              </div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)] mt-0.5 whitespace-nowrap">
                Web Vault
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {!collapsed && renderSyncBadge()}
            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? 'ขยายแถบเมนูด้านข้าง' : 'ย่อแถบเมนูด้านข้าง'}
              aria-label={collapsed ? 'ขยายแถบเมนูด้านข้าง' : 'ย่อแถบเมนูด้านข้าง'}
              className="kura-btn-ghost p-1.5"
            >
              <SidebarSimple size={16} weight="bold" />
            </button>
          </div>
        </div>

        {/* Search Trigger */}
        <div className={collapsed ? 'px-3 mb-2' : 'px-4 mb-3'}>
          <button
            type="button"
            onClick={onOpenSearch}
            title="ค้นหาทั้งคลัง (Ctrl + K)"
            className={`w-full flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] transition-colors ${
              collapsed ? 'justify-center p-2' : 'justify-between gap-2 px-3 py-2'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <MagnifyingGlass size={15} weight="bold" className="shrink-0" />
              {!collapsed && <span className="whitespace-nowrap">ค้นหาทั้งคลัง...</span>}
            </span>
            {!collapsed && <kbd className="kura-kbd">Ctrl K</kbd>}
          </button>
        </div>

        {/* Categorized Primary Navigation */}
        <nav
          className={`flex-1 py-1 space-y-3 overflow-y-auto overflow-x-hidden ${
            collapsed ? 'px-2.5' : 'px-3'
          }`}
          aria-label="เมนูหลัก"
        >
          {navGroups.map((group) => (
            <div key={group.groupLabel} className="space-y-0.5">
              {!collapsed ? (
                <div className="px-3 pt-1 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap">
                  {group.groupLabel}
                </div>
              ) : (
                <div className="mx-2 my-1.5 h-px bg-[var(--border-hairline)]" />
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <RoleGuard key={item.id} tab={item.id}>
                    <button
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      title={`${item.label} (Alt + ${item.hotkey})`}
                      className={`relative w-full flex items-center rounded-md text-[13.5px] transition-colors ${
                        collapsed ? 'justify-center py-2.5 px-2' : 'justify-between px-3 py-2'
                      } ${
                        active
                          ? 'bg-[var(--bg-active)] font-semibold text-[var(--text-primary)]'
                          : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon size={18} weight={active ? 'fill' : 'regular'} className="shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>

                      {!collapsed && typeof item.count === 'number' && item.count > 0 && (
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

                      {collapsed && item.urgent && (
                        <span className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-[var(--bar-ochre)]" />
                      )}
                    </button>
                  </RoleGuard>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Sidebar Summary & Account Controls */}
        <div
          className={`border-t border-[var(--border-hairline)] space-y-2.5 ${
            collapsed ? 'p-2.5' : 'p-4'
          }`}
        >
          {!collapsed && (
            <RoleGuard tab="assets">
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
            </RoleGuard>
          )}

          {/* Signed-in user or Login button */}
          {!collapsed ? (
            authUser ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold font-mono-num truncate">
                    @{authUser.username}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)]">
                    {syncStatus === 'error' ? 'รอซิงก์ข้อมูล' : 'เชื่อมต่อ Supabase แล้ว'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  title="ออกจากระบบ"
                  aria-label="ออกจากระบบ"
                  className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)] shrink-0"
                >
                  <SignOut size={15} weight="bold" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthScreen}
                className="kura-btn-secondary w-full py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5"
              >
                <SignIn size={14} weight="bold" />
                เข้าสู่ระบบ / สมัครสมาชิก
              </button>
            )
          ) : null}

          <div
            className={`flex items-center pt-1 border-t border-[var(--border-hairline)] ${
              collapsed ? 'flex-col gap-1' : 'justify-between gap-1'
            }`}
          >
            <RoleGuard tab="settings">
              <button
                type="button"
                onClick={() => onSelectTab('settings')}
                title="ตั้งค่า & สำรองข้อมูล"
                className={`inline-flex items-center rounded-md text-xs font-medium transition-colors ${
                  collapsed ? 'justify-center p-2' : 'flex-1 gap-2 px-2.5 py-1.5'
                } ${
                  activeTab === 'settings'
                    ? 'bg-[var(--bg-active)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <GearSix size={16} weight={activeTab === 'settings' ? 'fill' : 'bold'} />
                {!collapsed && <span className="whitespace-nowrap">ตั้งค่า & สำรอง</span>}
              </button>
            </RoleGuard>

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

      {/* Main Content Area */}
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
        <div className="grid grid-cols-7 h-15 px-0.5">
          {flatNavItems.map((item) => {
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

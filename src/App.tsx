'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { SWRConfig } from 'swr';
import { RoleGuard } from './components/auth/RoleGuard';
import { AppShell } from './components/layout/AppShell';
import { AuthScreen } from './components/modals/AuthScreen';
import { LockScreen } from './components/modals/LockScreen';
import { QuickCommandModal } from './components/modals/QuickCommandModal';
import { Toast } from './components/ui/Toast';
import { useVault } from './context/VaultContext';
import { VaultProvider } from './context/VaultProvider';
import type { NavTab } from './types/vault';
import { AssetsView } from './views/AssetsView';
import { CardsView } from './views/CardsView';
import { LedgerView } from './views/LedgerView';
import { LibraryView } from './views/LibraryView';
import { OverviewView } from './views/OverviewView';
import { PasswordsView } from './views/PasswordsView';
import { SettingsView } from './views/SettingsView';
import { SubscriptionsView } from './views/SubscriptionsView';

const ALT_TAB_MAP: Record<string, NavTab> = {
  '1': 'overview',
  '2': 'passwords',
  '3': 'assets',
  '4': 'ledger',
  '5': 'cards',
  '6': 'subscriptions',
  '7': 'library',
};

const VaultWorkspace: React.FC = () => {
  const {
    isInitialized,
    isLocked,
    lockVault,
    authUser,
    authLoading,
    localGuestMode,
    enterLocalGuestMode,
  } = useVault();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [autoOpenNewForTab, setAutoOpenNewForTab] = useState<NavTab | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const handleNavigate = useCallback((tab: NavTab, openNewModal = false) => {
    setActiveTab(tab);
    if (openNewModal) {
      setAutoOpenNewForTab(tab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearAutoOpen = useCallback(() => {
    setAutoOpenNewForTab(null);
  }, []);

  const showingWorkspace = Boolean(authUser || localGuestMode) && !isLocked && !authLoading;

  useEffect(() => {
    if (!showingWorkspace) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        lockVault();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && ALT_TAB_MAP[e.key]) {
        e.preventDefault();
        handleNavigate(ALT_TAB_MAP[e.key], false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showingWorkspace, lockVault, handleNavigate]);

  if (!isInitialized || authLoading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
        กำลังเชื่อมต่อคลังข้อมูล KURA...
      </div>
    );
  }

  // Show Login / Simple Signup / Forgot Password screen if not logged in (unless user enters local mode)
  if (!authUser && !localGuestMode) {
    return (
      <>
        <AuthScreen onContinueLocal={enterLocalGuestMode} />
        <Toast />
      </>
    );
  }

  if (isLocked) {
    return (
      <>
        <LockScreen />
        <Toast />
      </>
    );
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={(tab) => handleNavigate(tab, false)}
        onOpenSearch={() => setSearchOpen(true)}
      >
        <RoleGuard tab={activeTab} showDeniedPage>
          {activeTab === 'overview' && <OverviewView onNavigate={handleNavigate} />}
          {activeTab === 'passwords' && (
            <PasswordsView
              autoOpenNew={autoOpenNewForTab === 'passwords'}
              onConsumedAutoOpen={clearAutoOpen}
            />
          )}
          {activeTab === 'assets' && (
            <AssetsView
              autoOpenNew={autoOpenNewForTab === 'assets'}
              onConsumedAutoOpen={clearAutoOpen}
            />
          )}
          {activeTab === 'ledger' && (
            <LedgerView
              autoOpenNew={autoOpenNewForTab === 'ledger'}
              onConsumedAutoOpen={clearAutoOpen}
            />
          )}
          {activeTab === 'cards' && (
            <CardsView
              autoOpenNew={autoOpenNewForTab === 'cards'}
              onConsumedAutoOpen={clearAutoOpen}
            />
          )}
          {activeTab === 'subscriptions' && (
            <SubscriptionsView
              autoOpenNew={autoOpenNewForTab === 'subscriptions'}
              onConsumedAutoOpen={clearAutoOpen}
            />
          )}
          {activeTab === 'library' && (
            <LibraryView
              autoOpenNew={autoOpenNewForTab === 'library'}
              onConsumedAutoOpen={clearAutoOpen}
            />
          )}
          {activeTab === 'settings' && <SettingsView />}
        </RoleGuard>
      </AppShell>

      <QuickCommandModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={(tab) => handleNavigate(tab, false)}
      />

      <Toast />
    </>
  );
};

export function App() {
  return (
    <SWRConfig
      value={{
        revalidateIfStale: false,
        revalidateOnFocus: false,
        keepPreviousData: true,
        dedupingInterval: 60_000,
      }}
    >
      <VaultProvider>
        <VaultWorkspace />
      </VaultProvider>
    </SWRConfig>
  );
}

export default App;

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { LockScreen } from './components/modals/LockScreen';
import { QuickCommandModal } from './components/modals/QuickCommandModal';
import { Toast } from './components/ui/Toast';
import { useVault } from './context/VaultContext';
import { VaultProvider } from './context/VaultProvider';
import type { NavTab } from './types/vault';
import { AssetsView } from './views/AssetsView';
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
  '5': 'subscriptions',
  '6': 'library',
};

const VaultWorkspace: React.FC = () => {
  const { isInitialized, isLocked, lockVault } = useVault();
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

  // Global keyboard shortcuts:
  // Ctrl/Cmd + K (Search), Ctrl/Cmd + L (Lock Vault), Alt + 1..6 (Switch modules)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!isLocked) setSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (!isLocked) lockVault();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && ALT_TAB_MAP[e.key]) {
        e.preventDefault();
        if (!isLocked) {
          handleNavigate(ALT_TAB_MAP[e.key], false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked, lockVault, handleNavigate]);

  if (!isInitialized) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg-canvas)] text-xs text-[var(--text-muted)]">
        กำลังเปิดคลังข้อมูล KURA...
      </div>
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
    <VaultProvider>
      <VaultWorkspace />
    </VaultProvider>
  );
}

export default App;

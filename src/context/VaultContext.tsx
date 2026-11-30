import { createContext, useContext } from 'react';
import type {
  AssetItem,
  BookmarkItem,
  CardItem,
  DocumentItem,
  PasswordEntry,
  PrivateNote,
  SubscriptionItem,
  TransactionItem,
  VaultData,
  VaultPreferences,
} from '../types/vault';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface AuthUserInfo {
  id: string;
  username: string;
  email?: string;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  notice?: string;
}

export interface VaultContextValue {
  isInitialized: boolean;
  isEncrypted: boolean;
  isLocked: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;

  // Supabase Auth & Cloud Sync
  authUser: AuthUserInfo | null;
  authLoading: boolean;
  localGuestMode: boolean;
  enterLocalGuestMode: () => void;
  openAuthScreen: () => void;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  signInWithUsername: (username: string, password: string) => Promise<AuthActionResult>;
  signUpWithUsername: (
    username: string,
    password: string,
    seedSample: boolean
  ) => Promise<AuthActionResult>;
  requestPasswordReset: (usernameOrEmail: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;

  // Vault Security
  initializeVault: (mode: 'sample' | 'empty', passcode?: string) => Promise<void>;
  unlockVault: (passcode: string) => Promise<boolean>;
  lockVault: () => void;
  enableOrChangePasscode: (newPasscode: string) => Promise<void>;
  disablePasscode: () => Promise<void>;
  resetWithSampleData: () => Promise<void>;
  clearAllVaultData: () => Promise<void>;

  data: VaultData;
  updatePreferences: (patch: Partial<VaultPreferences>) => void;

  savePassword: (entry: Omit<PasswordEntry, 'id' | 'updatedAt'> & { id?: string }) => void;
  deletePassword: (id: string) => void;
  togglePinPassword: (id: string) => void;

  saveAsset: (entry: Omit<AssetItem, 'id' | 'updatedAt'> & { id?: string }) => void;
  deleteAsset: (id: string) => void;
  togglePinAsset: (id: string) => void;

  saveTransaction: (entry: Omit<TransactionItem, 'id' | 'createdAt'> & { id?: string }) => void;
  deleteTransaction: (id: string) => void;

  saveCard: (entry: Omit<CardItem, 'id' | 'updatedAt'> & { id?: string }) => void;
  deleteCard: (id: string) => void;
  addLinkedServiceToCard: (cardId: string, name: string, note?: string) => void;
  removeLinkedServiceFromCard: (cardId: string, serviceId: string) => void;
  toggleCardServiceMigrated: (cardId: string, serviceId: string) => void;
  migrateCardServices: (fromCardId: string, toCardId: string) => void;

  saveSubscription: (
    entry: Omit<SubscriptionItem, 'id' | 'updatedAt'> & { id?: string }
  ) => void;
  deleteSubscription: (id: string) => void;
  markSubscriptionPaid: (id: string, alsoRecordExpense: boolean) => void;

  saveBookmark: (entry: Omit<BookmarkItem, 'id' | 'updatedAt'> & { id?: string }) => void;
  deleteBookmark: (id: string) => void;
  togglePinBookmark: (id: string) => void;

  saveDocument: (entry: Omit<DocumentItem, 'id' | 'updatedAt'> & { id?: string }) => void;
  deleteDocument: (id: string) => void;
  uploadDocumentFile: (
    file: File
  ) => Promise<{ storagePath?: string; dataUrl?: string; fileName: string; mimeType: string; fileSize: number } | null>;
  resolveDocumentUrl: (doc: DocumentItem) => Promise<string | null>;

  saveNote: (entry: Omit<PrivateNote, 'id' | 'updatedAt'> & { id?: string }) => void;
  deleteNote: (id: string) => void;
  togglePinNote: (id: string) => void;

  exportBackupJson: () => string;
  importBackupJson: (
    rawJson: string,
    passcodeIfEncrypted?: string
  ) => Promise<'unlocked' | 'needs_passcode'>;
  exportLedgerCsv: () => string;

  toastMessage: string | null;
  showToast: (msg: string) => void;
  copyToClipboard: (value: string, label: string, autoClear?: boolean) => Promise<void>;

  installPromptEvent: BeforeInstallPromptEvent | null;
  isStandalonePwa: boolean;
  triggerPwaInstall: () => Promise<void>;
}

export const VaultContext = createContext<VaultContextValue | null>(null);

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used inside VaultProvider');
  }
  return ctx;
}

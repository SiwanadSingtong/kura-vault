export type NavTab =
  | 'overview'
  | 'passwords'
  | 'assets'
  | 'ledger'
  | 'cards'
  | 'subscriptions'
  | 'library'
  | 'settings';

export type ViewMode = 'table' | 'grid';

export type PasswordCategory =
  | 'banking'
  | 'work'
  | 'social'
  | 'shopping'
  | 'wifi_device'
  | 'other';

export interface PasswordEntry {
  id: string;
  title: string;
  username: string;
  password: string;
  url?: string;
  category: PasswordCategory;
  notes?: string;
  pinned?: boolean;
  updatedAt: string;
}

export type AssetCategory =
  | 'cash'
  | 'investment'
  | 'property'
  | 'valuables'
  | 'liability';

export interface AssetItem {
  id: string;
  name: string;
  category: AssetCategory;
  currentValue: number;
  costBasis?: number;
  institutionOrLocation?: string;
  identifier?: string;
  notes?: string;
  pinned?: boolean;
  updatedAt: string;
}

export type TransactionType = 'income' | 'expense';

export type TransactionCategory =
  | 'food'
  | 'transport'
  | 'bills'
  | 'shopping'
  | 'health'
  | 'entertainment'
  | 'saving'
  | 'salary'
  | 'freelance'
  | 'dividend'
  | 'other';

export interface TransactionItem {
  id: string;
  type: TransactionType;
  amount: number;
  category: TransactionCategory;
  title: string;
  date: string; // YYYY-MM-DD
  cardId?: string; // Optional link to credit/debit card
  note?: string;
  createdAt: string;
}

export type CardType = 'credit' | 'debit';

export type CardNetwork = 'visa' | 'mastercard' | 'jcb' | 'unionpay' | 'other';

export interface CardLinkedService {
  id: string;
  name: string;
  note?: string;
  migrated?: boolean; // Checklist flag when replacing card
}

export interface CardItem {
  id: string;
  name: string;
  bankName: string;
  cardType: CardType;
  network: CardNetwork;
  cardNumber?: string; // Optional full number (masked in UI; CVV is intentionally not stored)
  last4: string;
  holderName?: string;
  expiryMonth?: string; // MM
  expiryYear?: string; // YY or YYYY
  creditLimit?: number;
  statementDay?: number; // 1-31
  dueDay?: number; // 1-31
  linkedServices: CardLinkedService[];
  notes?: string;
  active: boolean;
  pinned?: boolean;
  updatedAt: string;
}

export type SubscriptionCategory =
  | 'streaming'
  | 'cloud_software'
  | 'internet_mobile'
  | 'insurance'
  | 'credit_card'
  | 'tax_vehicle'
  | 'other';

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly' | 'once';

export interface SubscriptionItem {
  id: string;
  name: string;
  category: SubscriptionCategory;
  amount: number;
  billingCycle: BillingCycle;
  nextDueDate: string; // YYYY-MM-DD
  reminderDaysBefore: number;
  autoPay?: boolean;
  paymentMethod?: string;
  cardId?: string; // Optional link to a saved card
  notes?: string;
  active: boolean;
  updatedAt: string;
}

export type BookmarkCategory =
  | 'finance_tax'
  | 'work_tools'
  | 'reading_ref'
  | 'personal_portal'
  | 'other';

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  category: BookmarkCategory;
  tags?: string[];
  notes?: string;
  pinned?: boolean;
  updatedAt: string;
}

export type DocumentCategory =
  | 'insurance'
  | 'identity'
  | 'warranty_receipt'
  | 'contract_tax'
  | 'other';

export interface DocumentItem {
  id: string;
  title: string;
  category: DocumentCategory;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  dataUrl?: string;
  storagePath?: string;
  externalUrl?: string;
  expiryDate?: string; // YYYY-MM-DD
  linkedAssetId?: string;
  notes?: string;
  updatedAt: string;
}

export type NoteCategory =
  | 'identity'
  | 'bank_account'
  | 'medical_insurance'
  | 'home_access'
  | 'recovery_key'
  | 'general';

export interface PrivateNote {
  id: string;
  title: string;
  category: NoteCategory;
  quickCopyValue?: string;
  content: string;
  isSensitive: boolean;
  pinned?: boolean;
  updatedAt: string;
}

export interface VaultPreferences {
  monthlyBudget: number;
  autoLockMinutes: number;
  currency: string;
  ownerName: string;
}

export interface VaultData {
  version: number;
  passwords: PasswordEntry[];
  assets: AssetItem[];
  transactions: TransactionItem[];
  cards: CardItem[];
  subscriptions: SubscriptionItem[];
  bookmarks: BookmarkItem[];
  documents: DocumentItem[];
  notes: PrivateNote[];
  preferences: VaultPreferences;
}

export interface EncryptedPayload {
  encrypted: true;
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export interface UnencryptedPayload {
  encrypted: false;
  data: VaultData;
  updatedAt: string;
}

export type StoredVaultEnvelope = EncryptedPayload | UnencryptedPayload;

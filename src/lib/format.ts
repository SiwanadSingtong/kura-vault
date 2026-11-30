import type {
  AssetCategory,
  BillingCycle,
  BookmarkCategory,
  CardNetwork,
  CardType,
  DocumentCategory,
  NoteCategory,
  PasswordCategory,
  SubscriptionCategory,
  TransactionCategory,
} from '../types/vault';

export function formatCurrency(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);

  if (showSign) {
    if (amount > 0) return `+฿${formatted}`;
    if (amount < 0) return `-฿${formatted}`;
  } else if (amount < 0) {
    return `-฿${formatted}`;
  }
  return `฿${formatted}`;
}

export function formatCompactCurrency(amount: number): string {
  const abs = Math.abs(amount);
  const prefix = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${prefix}฿${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 100_000) {
    return `${prefix}฿${(abs / 1_000).toFixed(0)}k`;
  }
  return formatCurrency(amount);
}

export function formatThaiDate(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(date);
}

export function formatThaiMonthYear(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return yearMonth;
  const date = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('th-TH', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateString(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T00:00:00`);
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function advanceBillingDate(isoDate: string, cycle: BillingCycle): string {
  const base = new Date(`${isoDate}T00:00:00`);
  if (cycle === 'monthly') {
    base.setMonth(base.getMonth() + 1);
  } else if (cycle === 'quarterly') {
    base.setMonth(base.getMonth() + 3);
  } else if (cycle === 'yearly') {
    base.setFullYear(base.getFullYear() + 1);
  }
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntil(isoDate: string): number {
  const today = new Date(`${getTodayDateString()}T00:00:00`);
  const target = new Date(`${isoDate}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatDueCountdown(days: number): {
  label: string;
  tone: 'danger' | 'warning' | 'info' | 'neutral';
} {
  if (days < 0) {
    return { label: `เลยกำหนด ${Math.abs(days)} วัน`, tone: 'danger' };
  }
  if (days === 0) {
    return { label: 'ครบกำหนดวันนี้', tone: 'danger' };
  }
  if (days <= 7) {
    return { label: `อีก ${days} วัน`, tone: 'warning' };
  }
  if (days <= 30) {
    return { label: `อีก ${days} วัน`, tone: 'info' };
  }
  return { label: `อีก ${days} วัน`, tone: 'neutral' };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getDomainFromUrl(url: string): string {
  try {
    const normalized = url.startsWith('http') ? url : `https://${url}`;
    return new URL(normalized).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function getCurrentYearMonth(): string {
  return getTodayDateString().slice(0, 7);
}

export function getMonthlyEquivalent(amount: number, cycle: BillingCycle): number {
  if (cycle === 'monthly') return amount;
  if (cycle === 'quarterly') return amount / 3;
  if (cycle === 'yearly') return amount / 12;
  return 0;
}

export function getYearlyEquivalent(amount: number, cycle: BillingCycle): number {
  if (cycle === 'monthly') return amount * 12;
  if (cycle === 'quarterly') return amount * 4;
  if (cycle === 'yearly') return amount;
  return amount;
}

export const PASSWORD_CATEGORY_META: Record<
  PasswordCategory,
  { label: string; badgeTone: 'info' | 'positive' | 'warning' | 'danger' | 'neutral' }
> = {
  banking: { label: 'ธนาคาร & การเงิน', badgeTone: 'positive' },
  work: { label: 'งาน & ระบบพัฒนา', badgeTone: 'info' },
  social: { label: 'อีเมล & โซเชียล', badgeTone: 'neutral' },
  shopping: { label: 'ช้อปปิ้ง & บริการ', badgeTone: 'warning' },
  wifi_device: { label: 'Wi-Fi & อุปกรณ์', badgeTone: 'info' },
  other: { label: 'อื่นๆ', badgeTone: 'neutral' },
};

export const ASSET_CATEGORY_META: Record<
  AssetCategory,
  {
    label: string;
    shortLabel: string;
    badgeTone: 'info' | 'positive' | 'warning' | 'danger' | 'neutral';
    barColor: string;
  }
> = {
  cash: {
    label: 'เงินสด & เงินฝากธนาคาร',
    shortLabel: 'เงินสด/ธนาคาร',
    badgeTone: 'positive',
    barColor: 'var(--bar-sage)',
  },
  investment: {
    label: 'การลงทุน (หุ้น / กองทุน / ทอง)',
    shortLabel: 'การลงทุน',
    badgeTone: 'info',
    barColor: 'var(--bar-slate)',
  },
  property: {
    label: 'อสังหาฯ & ยานพาหนะ',
    shortLabel: 'อสังหาฯ/รถ',
    badgeTone: 'warning',
    barColor: 'var(--bar-ochre)',
  },
  valuables: {
    label: 'อุปกรณ์ & ของสะสมมีค่า',
    shortLabel: 'อุปกรณ์/ของมีค่า',
    badgeTone: 'neutral',
    barColor: 'var(--bar-charcoal)',
  },
  liability: {
    label: 'หนี้สิน / ยอดผ่อนคงค้าง',
    shortLabel: 'หนี้สิน',
    badgeTone: 'danger',
    barColor: 'var(--bar-rose)',
  },
};

export const TRANSACTION_CATEGORY_META: Record<
  TransactionCategory,
  { label: string; type: 'expense' | 'income' | 'both' }
> = {
  food: { label: 'อาหาร & เครื่องดื่ม', type: 'expense' },
  transport: { label: 'เดินทาง & น้ำมัน', type: 'expense' },
  bills: { label: 'บิล ค่าน้ำ-ไฟ เน็ต', type: 'expense' },
  shopping: { label: 'ของใช้ & ช้อปปิ้ง', type: 'expense' },
  health: { label: 'สุขภาพ & ประกัน', type: 'expense' },
  entertainment: { label: 'ไลฟ์สไตล์ & บันเทิง', type: 'expense' },
  saving: { label: 'ออมเงิน & ลงทุน', type: 'expense' },
  salary: { label: 'เงินเดือนประจำ', type: 'income' },
  freelance: { label: 'งานเสริม / ฟรีแลนซ์', type: 'income' },
  dividend: { label: 'ปันผล & ดอกเบี้ย', type: 'income' },
  other: { label: 'อื่นๆ', type: 'both' },
};

export const SUBSCRIPTION_CATEGORY_META: Record<
  SubscriptionCategory,
  {
    label: string;
    badgeTone: 'info' | 'positive' | 'warning' | 'danger' | 'neutral';
    ledgerCategory: TransactionCategory;
  }
> = {
  streaming: { label: 'สตรีมมิ่ง & ความบันเทิง', badgeTone: 'neutral', ledgerCategory: 'entertainment' },
  cloud_software: { label: 'Cloud & ซอฟต์แวร์', badgeTone: 'info', ledgerCategory: 'bills' },
  internet_mobile: { label: 'เน็ตบ้าน & มือถือ', badgeTone: 'info', ledgerCategory: 'bills' },
  insurance: { label: 'ประกันสุขภาพ / รถยนต์', badgeTone: 'warning', ledgerCategory: 'health' },
  credit_card: { label: 'บัตรเครดิต & ผ่อนชำระ', badgeTone: 'danger', ledgerCategory: 'bills' },
  tax_vehicle: { label: 'ภาษี & ต่อทะเบียนรถ', badgeTone: 'warning', ledgerCategory: 'transport' },
  other: { label: 'อื่นๆ', badgeTone: 'neutral', ledgerCategory: 'other' },
};

export const BILLING_CYCLE_META: Record<BillingCycle, { label: string; shortLabel: string }> = {
  monthly: { label: 'รายเดือน', shortLabel: '/เดือน' },
  quarterly: { label: 'ทุก 3 เดือน', shortLabel: '/ไตรมาส' },
  yearly: { label: 'รายปี', shortLabel: '/ปี' },
  once: { label: 'ครบกำหนดครั้งเดียว', shortLabel: 'ครั้งเดียว' },
};

export const BOOKMARK_CATEGORY_META: Record<
  BookmarkCategory,
  { label: string; badgeTone: 'info' | 'positive' | 'warning' | 'danger' | 'neutral' }
> = {
  finance_tax: { label: 'การเงิน & ยื่นภาษี', badgeTone: 'positive' },
  work_tools: { label: 'เครื่องมือทำงาน', badgeTone: 'info' },
  reading_ref: { label: 'เอกสารอ้างอิง & บทความ', badgeTone: 'warning' },
  personal_portal: { label: 'พอร์ทัลส่วนตัว', badgeTone: 'neutral' },
  other: { label: 'อื่นๆ', badgeTone: 'neutral' },
};

export const DOCUMENT_CATEGORY_META: Record<
  DocumentCategory,
  { label: string; badgeTone: 'info' | 'positive' | 'warning' | 'danger' | 'neutral' }
> = {
  insurance: { label: 'กรมธรรม์ประกัน', badgeTone: 'warning' },
  identity: { label: 'เอกสารประจำตัว', badgeTone: 'info' },
  warranty_receipt: { label: 'ใบรับประกัน & ใบเสร็จ', badgeTone: 'positive' },
  contract_tax: { label: 'สัญญา & ภาษี', badgeTone: 'neutral' },
  other: { label: 'เอกสารอื่นๆ', badgeTone: 'neutral' },
};

export const NOTE_CATEGORY_META: Record<
  NoteCategory,
  { label: string; badgeTone: 'info' | 'positive' | 'warning' | 'danger' | 'neutral' }
> = {
  identity: { label: 'เอกสารสำคัญ / บัตร', badgeTone: 'info' },
  bank_account: { label: 'เลขบัญชี & พร้อมเพย์', badgeTone: 'positive' },
  medical_insurance: { label: 'กรมธรรม์ & สุขภาพ', badgeTone: 'warning' },
  home_access: { label: 'รหัสบ้าน & คอนโด', badgeTone: 'neutral' },
  recovery_key: { label: 'Recovery Key & ซอฟต์แวร์', badgeTone: 'danger' },
  general: { label: 'บันทึกทั่วไป', badgeTone: 'neutral' },
};

export const CARD_TYPE_META: Record<
  CardType,
  { label: string; shortLabel: string; badgeTone: 'info' | 'positive' }
> = {
  credit: { label: 'บัตรเครดิต', shortLabel: 'Credit', badgeTone: 'info' },
  debit: { label: 'บัตรเดบิต', shortLabel: 'Debit', badgeTone: 'positive' },
};

export const CARD_NETWORK_META: Record<CardNetwork, { label: string }> = {
  visa: { label: 'VISA' },
  mastercard: { label: 'Mastercard' },
  jcb: { label: 'JCB' },
  unionpay: { label: 'UnionPay' },
  other: { label: 'อื่นๆ' },
};

export function formatCardNumberDisplay(cardNumber?: string, last4?: string, revealed = false): string {
  const digits = (cardNumber || '').replace(/\D/g, '');
  if (revealed && digits.length >= 8) {
    return digits.replace(/(.{4})/g, '$1 ').trim();
  }
  const tail = last4 || digits.slice(-4) || '••••';
  return `•••• •••• •••• ${tail}`;
}

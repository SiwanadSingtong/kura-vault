import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  'https://rkpbhxsftkwogyqwcvtj.supabase.co';

const SUPABASE_ANON_KEY = (
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || ''
).trim();

export function isValidSupabaseKeyFormat(key: string): boolean {
  return key.startsWith('sb_publishable_') || (key.startsWith('eyJ') && key.length > 80);
}

export const isSupabaseKeyMalformed = Boolean(
  SUPABASE_ANON_KEY && !isValidSupabaseKeyFormat(SUPABASE_ANON_KEY)
);

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && isValidSupabaseKeyFormat(SUPABASE_ANON_KEY)
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const SYNTHETIC_DOMAIN = 'vault.kura.app';
export const DOCUMENTS_BUCKET = 'kura-documents';

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsernameOrEmail(raw: string): boolean {
  const cleaned = normalizeUsername(raw);
  if (!cleaned) return false;
  if (cleaned.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
  }
  return /^[a-z0-9._-]{3,32}$/.test(cleaned);
}

const RESERVED_USERNAMES = new Set([
  'admin',
  'admin123',
  'administrator',
  'root',
  'superuser',
  'sysadmin',
  'system',
  'support',
  'staff',
  'mod',
  'moderator',
  'official',
  'kura',
  'kuravault',
  'owner',
  'master',
  'user',
  'guest',
  'test',
  'demo',
  'null',
  'undefined',
  'anonymous',
  'security',
  'helpdesk',
]);

const INAPPROPRIATE_KEYWORDS = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'dick',
  'pussy',
  'porn',
  'sex',
  'nazi',
  'hitler',
  'kuay',
  'kuy',
  'ควย',
  'เหี้ย',
  'สัส',
  'เย็ด',
  'หี',
];

export function validateSignupUsername(raw: string): { ok: boolean; error?: string } {
  const cleaned = normalizeUsername(raw);

  if (!cleaned) {
    return { ok: false, error: 'กรุณาระบุ Username' };
  }

  if (!isValidUsernameOrEmail(cleaned)) {
    return {
      ok: false,
      error:
        'Username ต้องเป็นภาษาอังกฤษ ตัวเลข จุด (.) ขีดล่าง (_) หรือขีดกลาง (-) ความยาว 3–32 ตัวอักษร',
    };
  }

  const baseName = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned;
  const compact = baseName.replace(/[._-]/g, '');

  if (
    RESERVED_USERNAMES.has(baseName) ||
    RESERVED_USERNAMES.has(compact) ||
    /^admin\d*$/.test(compact) ||
    compact.startsWith('admin')
  ) {
    return {
      ok: false,
      error: `ไม่อนุญาตให้ใช้ "${raw.trim()}" เนื่องจากเป็นชื่อสงวนของระบบหรือคาดเดาได้ง่าย`,
    };
  }

  if (INAPPROPRIATE_KEYWORDS.some((word) => compact.includes(word))) {
    return {
      ok: false,
      error: 'Username นี้มีคำที่ไม่เหมาะสม กรุณาใช้ชื่ออื่น',
    };
  }

  return { ok: true };
}

export function usernameToSupabaseEmail(raw: string): string {
  const cleaned = normalizeUsername(raw);
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned}@${SYNTHETIC_DOMAIN}`;
}

export function extractDisplayUsername(
  email?: string | null,
  metadata?: Record<string, unknown>
): string {
  const metaName = metadata?.username;
  if (typeof metaName === 'string' && metaName.trim()) {
    return metaName.trim();
  }
  if (!email) return 'user';
  if (email.endsWith(`@${SYNTHETIC_DOMAIN}`)) {
    return email.slice(0, -(SYNTHETIC_DOMAIN.length + 1));
  }
  return email;
}

export async function uploadDocumentToStorage(
  userId: string,
  docId: string,
  file: File
): Promise<{ storagePath: string } | null> {
  if (!supabase) return null;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${docId}-${safeName}`;

  const { error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storagePath, file, { upsert: true, contentType: file.type });

  if (error) {
    throw error;
  }
  return { storagePath };
}

export async function getSignedDocumentUrl(storagePath: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(storagePath, 60 * 10); // 10 minutes signed URL

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export async function deleteDocumentFromStorage(storagePath: string): Promise<void> {
  if (!supabase || !storagePath) return;
  await supabase.storage.from(DOCUMENTS_BUCKET).remove([storagePath]);
}

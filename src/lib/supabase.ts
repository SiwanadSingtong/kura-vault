import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  'https://rkpbhxsftkwogyqwcvtj.supabase.co';

const SUPABASE_ANON_KEY = (
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || ''
).trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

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

import { evaluatePasswordStrength } from './crypto';
import { supabase } from './supabase';
import type { VaultData } from '../types/vault';

export type SearchScope =
  | 'passwords'
  | 'assets'
  | 'cards'
  | 'subscriptions'
  | 'bookmarks'
  | 'documents'
  | 'notes';

export interface SearchRequestBody {
  scope: SearchScope;
  query: string;
  filters?: {
    category?: string;
  };
  pagination?: {
    page?: number;
    limit?: number;
  };
  sort?: {
    field?: string;
    direction?: 'asc' | 'desc';
  };
}

export interface SearchResponseMeta {
  scope: SearchScope;
  query: string;
  total: number;
  page: number;
  limit: number;
  source: 'supabase_rpc' | 'local_fallback';
  encrypted?: boolean;
}

export interface SearchResponseBody<T> {
  ok: boolean;
  meta: SearchResponseMeta;
  data: T[];
  error?: {
    code: string;
    message: string;
  };
}

function runLocalSearch<T>(body: SearchRequestBody, vaultData: VaultData): SearchResponseBody<T> {
  const q = body.query.trim().toLowerCase();
  const category = body.filters?.category || 'all';
  const page = Math.max(1, body.pagination?.page || 1);
  const limit = Math.min(100, Math.max(1, body.pagination?.limit || 50));

  let matched: unknown[] = [];

  if (body.scope === 'passwords') {
    matched = vaultData.passwords.filter((item) => {
      if (category === 'weak') {
        if (evaluatePasswordStrength(item.password).score > 2) return false;
      } else if (category !== 'all' && item.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        (item.url || '').toLowerCase().includes(q)
      );
    });
  } else if (body.scope === 'bookmarks') {
    matched = vaultData.bookmarks.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  } else if (body.scope === 'documents') {
    matched = vaultData.documents.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.fileName || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q)
      );
    });
  } else if (body.scope === 'notes') {
    matched = vaultData.notes.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        (item.quickCopyValue || '').toLowerCase().includes(q)
      );
    });
  } else if (body.scope === 'assets') {
    matched = vaultData.assets.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.institutionOrLocation || '').toLowerCase().includes(q) ||
        (item.identifier || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q)
      );
    });
  } else if (body.scope === 'cards') {
    matched = vaultData.cards.filter((item) => {
      if (category !== 'all' && item.cardType !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.bankName.toLowerCase().includes(q) ||
        item.last4.includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        item.linkedServices.some((s) => s.name.toLowerCase().includes(q))
      );
    });
  } else if (body.scope === 'subscriptions') {
    matched = vaultData.subscriptions.filter((item) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.paymentMethod || '').toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q)
      );
    });
  }

  const start = (page - 1) * limit;
  const paged = matched.slice(start, start + limit) as T[];

  return {
    ok: true,
    meta: {
      scope: body.scope,
      query: body.query,
      total: matched.length,
      page,
      limit,
      source: 'local_fallback',
    },
    data: paged,
  };
}

export async function searchVaultBackend<T>(
  body: SearchRequestBody,
  options: {
    useSupabaseRpc: boolean;
    isEncrypted: boolean;
    localFallbackData: VaultData;
  }
): Promise<SearchResponseBody<T>> {
  const { useSupabaseRpc, isEncrypted, localFallbackData } = options;

  // If E2EE encrypted or not authenticated, search decrypted local state using the same contract
  if (!useSupabaseRpc || isEncrypted || !supabase) {
    return runLocalSearch<T>(body, localFallbackData);
  }

  try {
    const { data, error } = await supabase.rpc('search_user_vault', {
      p_body: body,
    });

    if (error || !data || data.ok === false || data.meta?.encrypted) {
      return runLocalSearch<T>(body, localFallbackData);
    }

    const response = data as SearchResponseBody<T>;

    // Apply client-side weak password filter if requested (depends on strength helper)
    if (body.scope === 'passwords' && body.filters?.category === 'weak') {
      const filtered = (response.data as unknown as VaultData['passwords']).filter(
        (p) => evaluatePasswordStrength(p.password).score <= 2
      );
      return {
        ...response,
        meta: { ...response.meta, total: filtered.length },
        data: filtered as unknown as T[],
      };
    }

    return response;
  } catch {
    return runLocalSearch<T>(body, localFallbackData);
  }
}

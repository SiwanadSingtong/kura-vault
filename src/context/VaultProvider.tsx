import type { User } from '@supabase/supabase-js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createEmptyVaultData,
  createSampleVaultData,
  normalizeVaultData,
} from '../data/sampleData';
import { createId, decryptVaultJson, encryptVaultJson } from '../lib/crypto';
import {
  advanceBillingDate,
  getTodayDateString,
  SUBSCRIPTION_CATEGORY_META,
} from '../lib/format';
import {
  deleteDocumentFromStorage,
  extractDisplayUsername,
  getSignedDocumentUrl,
  isSupabaseConfigured,
  normalizeUsername,
  supabase,
  uploadDocumentToStorage,
  usernameToSupabaseEmail,
  validateSignupUsername,
} from '../lib/supabase';
import { invalidateVaultSearchCache } from '../lib/useVaultSearch';
import type {
  AssetItem,
  BookmarkItem,
  CardItem,
  DocumentItem,
  EncryptedPayload,
  PasswordEntry,
  PrivateNote,
  StoredVaultEnvelope,
  SubscriptionItem,
  TransactionItem,
  VaultData,
  VaultPreferences,
} from '../types/vault';
import {
  type AuthActionResult,
  type AuthUserInfo,
  type BeforeInstallPromptEvent,
  type SyncStatus,
  VaultContext,
  type VaultContextValue,
} from './VaultContext';

const STORAGE_KEY = 'kura_personal_vault_v1';
const THEME_KEY = 'kura_theme_v1';
const MAX_LOCAL_FILE_BYTES = 2 * 1024 * 1024; // 2 MB fallback in local mode
const MAX_CLOUD_FILE_BYTES = 10 * 1024 * 1024; // 10 MB in Supabase Storage

interface InitialVaultSnapshot {
  data: VaultData;
  isEncrypted: boolean;
  isLocked: boolean;
}

interface RemoteVaultRow {
  user_id: string;
  username: string;
  encrypted: boolean;
  payload: unknown;
  updated_at: string;
}

function loadInitialVaultSnapshot(): InitialVaultSnapshot {
  if (typeof window === 'undefined') {
    return { data: createEmptyVaultData(), isEncrypted: false, isLocked: false };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const starter = createSampleVaultData();
      const envelope: StoredVaultEnvelope = {
        encrypted: false,
        data: starter,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
      return { data: starter, isEncrypted: false, isLocked: false };
    }
    const parsed = JSON.parse(raw) as StoredVaultEnvelope;
    if (parsed.encrypted) {
      return { data: createEmptyVaultData(), isEncrypted: true, isLocked: true };
    }
    const normalized = normalizeVaultData(parsed.data);
    return { data: normalized, isEncrypted: false, isLocked: false };
  } catch {
    return { data: createSampleVaultData(), isEncrypted: false, isLocked: false };
  }
}

function mapSupabaseUser(user: User): AuthUserInfo {
  return {
    id: user.id,
    username: extractDisplayUsername(user.email, user.user_metadata),
    email: user.email,
  };
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid api key')) {
    return 'API Key ในไฟล์ .env ไม่ถูกต้อง (ต้องใช้ Publishable key ที่ขึ้นต้นด้วย sb_publishable_... หรือ anon key ที่ขึ้นต้นด้วย eyJ... จากหน้า Project Settings -> API Keys ไม่ใช่รหัสผ่าน Database)';
  }
  if (lower.includes('email_address_invalid') || lower.includes('is invalid')) {
    return 'Supabase ปฏิเสธรูปแบบอีเมลจำลองของ Username นี้ (เนื่องจากไม่มี MX Record) แนะนำให้สมัครด้วยอีเมลจริง หรือสร้างผู้ใช้ใน Supabase Dashboard -> Authentication -> Users';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Username หรือรหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง';
  }
  if (lower.includes('email not confirmed')) {
    return 'บัญชีนี้รอการยืนยันอีเมล — กรุณาปิด "Confirm email" ใน Supabase Dashboard -> Authentication -> Providers -> Email เพื่อให้สมัครด้วย Username ได้ทันที';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Username นี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่นหรือสลับไปหน้าเข้าสู่ระบบ';
  }
  if (lower.includes('password should be at least')) {
    return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
  }
  return message;
}

export const VaultProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [initialSnapshot] = useState<InitialVaultSnapshot>(() => loadInitialVaultSnapshot());
  const [isInitialized, setIsInitialized] = useState<boolean>(true);
  const [isEncrypted, setIsEncrypted] = useState<boolean>(initialSnapshot.isEncrypted);
  const [isLocked, setIsLocked] = useState<boolean>(initialSnapshot.isLocked);
  const [data, setData] = useState<VaultData>(initialSnapshot.data);

  // Supabase Auth & Sync state
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => isSupabaseConfigured);
  const [localGuestMode, setLocalGuestMode] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const authUserRef = useRef<AuthUserInfo | null>(null);
  const activePasscodeRef = useRef<string | null>(null);
  const pendingSeedOnFirstLoginRef = useRef<boolean | null>(null);
  const authActionInProgressRef = useRef<boolean>(false);
  const pullInFlightRef = useRef<Promise<void> | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const clipboardTimerRef = useRef<number | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);

    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((meta) => {
      meta.setAttribute('content', theme === 'dark' ? '#161D2B' : '#F7F6F3');
    });
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
      setIsStandalonePwa(true);
      showToast('ติดตั้งแอพ KURA ลงบนอุปกรณ์เรียบร้อยแล้ว');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [showToast]);

  const triggerPwaInstall = useCallback(async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPromptEvent(null);
    }
  }, [installPromptEvent]);

  // Push current envelope to Supabase user_vaults
  const pushEnvelopeToCloud = useCallback(
    async (user: AuthUserInfo, envelope: StoredVaultEnvelope) => {
      if (!supabase) return;
      setSyncStatus('syncing');
      setSyncError(null);
      const { error } = await supabase.from('user_vaults').upsert(
        {
          user_id: user.id,
          username: user.username,
          encrypted: envelope.encrypted,
          payload: envelope.encrypted
            ? {
                salt: envelope.salt,
                iv: envelope.iv,
                ciphertext: envelope.ciphertext,
              }
            : envelope.data,
          updated_at: envelope.updatedAt,
        },
        { onConflict: 'user_id' }
      );

      if (error) {
        setSyncStatus('error');
        setSyncError(
          error.message.includes('relation') || error.code === '42P01'
            ? 'ยังไม่ได้รันไฟล์ supabase/schema.sql ใน Supabase SQL Editor'
            : error.message
        );
      } else {
        setSyncStatus('synced');
        setSyncError(null);
        setLastSyncedAt(envelope.updatedAt);
      }
    },
    []
  );

  const persistVault = useCallback(
    async (nextData: VaultData, passcode: string | null) => {
      const now = new Date().toISOString();
      let envelope: StoredVaultEnvelope;

      try {
        if (passcode && passcode.trim().length > 0) {
          const encrypted = await encryptVaultJson(JSON.stringify(nextData), passcode);
          envelope = {
            encrypted: true,
            ...encrypted,
            updatedAt: now,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
          setIsEncrypted(true);
        } else {
          envelope = {
            encrypted: false,
            data: nextData,
            updatedAt: now,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
          setIsEncrypted(false);
        }
      } catch {
        showToast('พื้นที่จัดเก็บบนเบราว์เซอร์เต็ม กรุณาลดขนาดไฟล์แนบหรือสำรองข้อมูล');
        return;
      }

      if (authUserRef.current && supabase) {
        await pushEnvelopeToCloud(authUserRef.current, envelope);
      }
      void invalidateVaultSearchCache();
    },
    [pushEnvelopeToCloud, showToast]
  );

  // Pull user's vault from Supabase when logged in (serialized to avoid race conditions)
  const pullCloudVault = useCallback(
    async (user: AuthUserInfo) => {
      if (!supabase) return;
      if (pullInFlightRef.current) {
        await pullInFlightRef.current;
      }

      const run = (async () => {
        setSyncStatus('syncing');
        setSyncError(null);

        const { data: row, error } = await supabase
          .from('user_vaults')
          .select('user_id, username, encrypted, payload, updated_at')
          .eq('user_id', user.id)
          .maybeSingle<RemoteVaultRow>();

        if (error) {
          setSyncStatus('error');
          setSyncError(
            error.message.includes('relation') || error.code === '42P01'
              ? 'ยังไม่ได้สร้างตารางใน Supabase (กรุณารัน supabase/schema.sql)'
              : error.message
          );
          return;
        }

        if (!row) {
          // Brand-new account: create empty (or seeded) vault and push up to Supabase
          const shouldSeed = pendingSeedOnFirstLoginRef.current ?? false;
          pendingSeedOnFirstLoginRef.current = null;
          const fresh = shouldSeed ? createSampleVaultData() : createEmptyVaultData();
          fresh.preferences.ownerName = user.username;
          activePasscodeRef.current = null;
          setData(fresh);
          setIsEncrypted(false);
          setIsLocked(false);

          const envelope: StoredVaultEnvelope = {
            encrypted: false,
            data: fresh,
            updatedAt: new Date().toISOString(),
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
          await pushEnvelopeToCloud(user, envelope);
          return;
        }

        if (row.encrypted) {
          const cipherPayload = row.payload as { salt: string; iv: string; ciphertext: string };
          const envelope: EncryptedPayload = {
            encrypted: true,
            salt: cipherPayload.salt,
            iv: cipherPayload.iv,
            ciphertext: cipherPayload.ciphertext,
            updatedAt: row.updated_at,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
          setIsEncrypted(true);
          if (activePasscodeRef.current) {
            try {
              const plain = await decryptVaultJson(envelope, activePasscodeRef.current);
              setData(normalizeVaultData(JSON.parse(plain) as Partial<VaultData>));
              setIsLocked(false);
            } catch {
              activePasscodeRef.current = null;
              setIsLocked(true);
            }
          } else {
            setIsLocked(true);
          }
          setSyncStatus('synced');
          setLastSyncedAt(row.updated_at);
          void invalidateVaultSearchCache();
        } else {
          const normalized = normalizeVaultData(row.payload as Partial<VaultData>);
          const envelope: StoredVaultEnvelope = {
            encrypted: false,
            data: normalized,
            updatedAt: row.updated_at,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
          setData(normalized);
          setIsEncrypted(false);
          setIsLocked(false);
          setSyncStatus('synced');
          setLastSyncedAt(row.updated_at);
          void invalidateVaultSearchCache();
        }
      })();

      pullInFlightRef.current = run;
      try {
        await run;
      } finally {
        if (pullInFlightRef.current === run) {
          pullInFlightRef.current = null;
        }
      }
    },
    [pushEnvelopeToCloud]
  );

  // Listen to Supabase Auth session on mount
  useEffect(() => {
    if (!supabase) return;

    let mounted = true;
    supabase.auth
      .getSession()
      .then(async ({ data: sessionData }) => {
        if (!mounted) return;
        const supaUser = sessionData.session?.user;
        if (supaUser) {
          const mapped = mapSupabaseUser(supaUser);
          authUserRef.current = mapped;
          setAuthUser(mapped);
          setLocalGuestMode(false);
          await pullCloudVault(mapped);
        } else {
          authUserRef.current = null;
          setAuthUser(null);
          setSyncStatus('local');
        }
      })
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        authUserRef.current = null;
        activePasscodeRef.current = null;
        setAuthUser(null);
        setSyncStatus('local');
        setLastSyncedAt(null);
        setSyncError(null);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        const mapped = mapSupabaseUser(session.user);
        const changedUser = authUserRef.current?.id !== mapped.id;
        authUserRef.current = mapped;
        setAuthUser(mapped);
        setLocalGuestMode(false);
        if (!authActionInProgressRef.current && (changedUser || event === 'SIGNED_IN')) {
          void pullCloudVault(mapped);
        }
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [pullCloudVault]);

  // Auto-resync with Supabase when returning to the browser tab or reconnecting online
  useEffect(() => {
    if (!authUser || !supabase) return;
    const handleResync = () => {
      if (document.visibilityState === 'visible' && authUserRef.current && !authActionInProgressRef.current) {
        void pullCloudVault(authUserRef.current);
      }
    };
    window.addEventListener('focus', handleResync);
    window.addEventListener('online', handleResync);
    return () => {
      window.removeEventListener('focus', handleResync);
      window.removeEventListener('online', handleResync);
    };
  }, [authUser, pullCloudVault]);

  // Auth methods
  const signInWithUsername = useCallback(
    async (username: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { ok: false, error: 'ยังไม่ได้ตั้งค่า NEXT_PUBLIC_SUPABASE_ANON_KEY ในไฟล์ .env' };
      }
      authActionInProgressRef.current = true;
      try {
        const email = usernameToSupabaseEmail(username);
        const { data: res, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !res.user) {
          return { ok: false, error: translateAuthError(error?.message || 'เข้าสู่ระบบไม่สำเร็จ') };
        }
        const mapped = mapSupabaseUser(res.user);
        authUserRef.current = mapped;
        setAuthUser(mapped);
        setLocalGuestMode(false);
        await pullCloudVault(mapped);
        showToast(`ยินดีต้อนรับ ${mapped.username}`);
        return { ok: true };
      } finally {
        authActionInProgressRef.current = false;
      }
    },
    [pullCloudVault, showToast]
  );

  const signUpWithUsername = useCallback(
    async (username: string, password: string, seedSample: boolean): Promise<AuthActionResult> => {
      if (!supabase) {
        return { ok: false, error: 'ยังไม่ได้ตั้งค่า NEXT_PUBLIC_SUPABASE_ANON_KEY ในไฟล์ .env' };
      }
      const check = validateSignupUsername(username);
      if (!check.ok) {
        return { ok: false, error: check.error };
      }
      authActionInProgressRef.current = true;
      try {
        const cleanName = normalizeUsername(username);
        const email = usernameToSupabaseEmail(cleanName);
        pendingSeedOnFirstLoginRef.current = seedSample;

        const { data: res, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username: cleanName },
          },
        });

        if (error) {
          pendingSeedOnFirstLoginRef.current = null;
          return { ok: false, error: translateAuthError(error.message) };
        }

        if (!res.session || !res.user) {
          pendingSeedOnFirstLoginRef.current = null;
          return {
            ok: true,
            notice:
              'สร้างบัญชีเรียบร้อยแล้ว แต่โปรเจค Supabase ยังเปิด "Confirm email" อยู่ — แนะนำให้ปิด Confirm email ใน Supabase Dashboard -> Authentication -> Providers -> Email แล้วลองเข้าสู่ระบบด้วย Username นี้ได้เลยครับ',
          };
        }

        const mapped = mapSupabaseUser(res.user);
        authUserRef.current = mapped;
        setAuthUser(mapped);
        setLocalGuestMode(false);
        await pullCloudVault(mapped);
        showToast(`สมัครสมาชิกและสร้างคลังข้อมูลให้ ${mapped.username} เรียบร้อย`);
        return { ok: true };
      } finally {
        authActionInProgressRef.current = false;
      }
    },
    [pullCloudVault, showToast]
  );

  const requestPasswordReset = useCallback(
    async (usernameOrEmail: string): Promise<AuthActionResult> => {
      const cleaned = normalizeUsername(usernameOrEmail);
      if (cleaned.includes('@') && supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(cleaned, {
          redirectTo: window.location.origin,
        });
        if (error) {
          return { ok: false, error: translateAuthError(error.message) };
        }
        return {
          ok: true,
          notice: `ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมล ${cleaned} แล้ว (หากมีบัญชีนี้อยู่ในระบบ)`,
        };
      }
      return {
        ok: true,
        notice: `รับคำขอรีเซ็ตรหัสผ่านของบัญชี "${cleaned}" ไว้แล้ว — หน้านี้เตรียมรอเชื่อมระบบกู้คืนรหัสผ่านที่คุณจะเลือกในขั้นตอนถัดไป (ระหว่างนี้สามารถรีเซ็ตรหัสได้โดยตรงที่ Supabase Dashboard -> Authentication -> Users)`,
      };
    },
    []
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    authUserRef.current = null;
    activePasscodeRef.current = null;
    setAuthUser(null);
    setLocalGuestMode(false);
    setSyncStatus('local');
    setLastSyncedAt(null);
    setSyncError(null);
    showToast('ออกจากระบบเรียบร้อยแล้ว');
  }, [showToast]);

  const syncNow = useCallback(async () => {
    if (!authUserRef.current || !supabase) {
      showToast('ยังไม่ได้เข้าสู่ระบบ Cloud Sync');
      return;
    }
    await pullCloudVault(authUserRef.current);
    showToast('ซิงก์ข้อมูลล่าสุดกับ Supabase เรียบร้อยแล้ว');
  }, [pullCloudVault, showToast]);

  const enterLocalGuestMode = useCallback(() => {
    setLocalGuestMode(true);
  }, []);

  const openAuthScreen = useCallback(() => {
    setLocalGuestMode(false);
  }, []);

  // Auto-lock timer when Master Passcode encryption is active
  useEffect(() => {
    if (!isEncrypted || isLocked) return;
    const minutes = data.preferences.autoLockMinutes;
    if (!minutes || minutes <= 0) return;

    let timeoutId: number;
    const resetTimer = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        activePasscodeRef.current = null;
        setIsLocked(true);
        showToast('ล็อกคลังข้อมูลอัตโนมัติเนื่องจากไม่มีการใช้งาน');
      }, minutes * 60 * 1000);
    };

    resetTimer();
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timeoutId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [isEncrypted, isLocked, data.preferences.autoLockMinutes, showToast]);

  const initializeVault = useCallback(
    async (mode: 'sample' | 'empty', passcode?: string) => {
      const initial = mode === 'sample' ? createSampleVaultData() : createEmptyVaultData();
      const cleanPass = passcode?.trim() ? passcode.trim() : null;
      activePasscodeRef.current = cleanPass;
      setData(initial);
      await persistVault(initial, cleanPass);
      setIsLocked(false);
      setIsInitialized(true);
      showToast(cleanPass ? 'สร้างคลังข้อมูลและเข้ารหัส AES-256 เรียบร้อย' : 'พร้อมใช้งานคลังข้อมูลส่วนตัว');
    },
    [persistVault, showToast]
  );

  const unlockVault = useCallback(async (passcode: string): Promise<boolean> => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    try {
      const envelope = JSON.parse(raw) as StoredVaultEnvelope;
      if (!envelope.encrypted) {
        setData(normalizeVaultData(envelope.data));
        setIsLocked(false);
        return true;
      }
      const plain = await decryptVaultJson(envelope, passcode);
      const parsedData = normalizeVaultData(JSON.parse(plain) as Partial<VaultData>);
      activePasscodeRef.current = passcode;
      setData(parsedData);
      setIsLocked(false);
      return true;
    } catch {
      return false;
    }
  }, []);

  const lockVault = useCallback(() => {
    if (!isEncrypted) {
      showToast('ตั้งรหัสผ่านหลัก (Master Passcode) ในหน้าตั้งค่าก่อนเพื่อล็อกคลังข้อมูล');
      return;
    }
    activePasscodeRef.current = null;
    setIsLocked(true);
    showToast('ล็อกคลังข้อมูลแล้ว');
  }, [isEncrypted, showToast]);

  const enableOrChangePasscode = useCallback(
    async (newPasscode: string) => {
      const trimmed = newPasscode.trim();
      if (!trimmed) return;
      activePasscodeRef.current = trimmed;
      await persistVault(data, trimmed);
      showToast('เปิดใช้งานการเข้ารหัส AES-256-GCM เรียบร้อยแล้ว');
    },
    [data, persistVault, showToast]
  );

  const disablePasscode = useCallback(async () => {
    activePasscodeRef.current = null;
    await persistVault(data, null);
    setIsLocked(false);
    showToast('ยกเลิกการล็อกด้วยรหัสผ่านแล้ว');
  }, [data, persistVault, showToast]);

  const mutateVault = useCallback(
    (updater: (prev: VaultData) => VaultData) => {
      setData((prev) => {
        const next = updater(prev);
        void persistVault(next, activePasscodeRef.current);
        return next;
      });
    },
    [persistVault]
  );

  const updatePreferences = useCallback(
    (patch: Partial<VaultPreferences>) => {
      mutateVault((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
      showToast('บันทึกการตั้งค่าแล้ว');
    },
    [mutateVault, showToast]
  );

  // Passwords
  const savePassword = useCallback(
    (entry: Omit<PasswordEntry, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = getTodayDateString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            passwords: prev.passwords.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, updatedAt: today } : item
            ),
          };
        }
        const created: PasswordEntry = { ...entry, id: createId(), updatedAt: today };
        return { ...prev, passwords: [created, ...prev.passwords] };
      });
      showToast(entry.id ? 'อัปเดตรหัสผ่านแล้ว' : 'บันทึกรหัสผ่านใหม่แล้ว');
    },
    [mutateVault, showToast]
  );

  const deletePassword = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        passwords: prev.passwords.filter((item) => item.id !== id),
      }));
      showToast('ลบรายการรหัสผ่านแล้ว');
    },
    [mutateVault, showToast]
  );

  const togglePinPassword = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        passwords: prev.passwords.map((item) =>
          item.id === id ? { ...item, pinned: !item.pinned } : item
        ),
      }));
    },
    [mutateVault]
  );

  // Assets
  const saveAsset = useCallback(
    (entry: Omit<AssetItem, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = getTodayDateString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            assets: prev.assets.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, updatedAt: today } : item
            ),
          };
        }
        const created: AssetItem = { ...entry, id: createId(), updatedAt: today };
        return { ...prev, assets: [created, ...prev.assets] };
      });
      showToast(entry.id ? 'อัปเดตข้อมูลทรัพย์สินแล้ว' : 'เพิ่มรายการทรัพย์สินแล้ว');
    },
    [mutateVault, showToast]
  );

  const deleteAsset = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        assets: prev.assets.filter((item) => item.id !== id),
      }));
      showToast('ลบรายการทรัพย์สินแล้ว');
    },
    [mutateVault, showToast]
  );

  const togglePinAsset = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        assets: prev.assets.map((item) =>
          item.id === id ? { ...item, pinned: !item.pinned } : item
        ),
      }));
    },
    [mutateVault]
  );

  // Transactions
  const saveTransaction = useCallback(
    (entry: Omit<TransactionItem, 'id' | 'createdAt'> & { id?: string }) => {
      const nowIso = new Date().toISOString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            transactions: prev.transactions.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, createdAt: item.createdAt } : item
            ),
          };
        }
        const created: TransactionItem = { ...entry, id: createId(), createdAt: nowIso };
        return { ...prev, transactions: [created, ...prev.transactions] };
      });
      showToast(entry.id ? 'แก้ไขรายการรับ-จ่ายแล้ว' : 'บันทึกรายการรับ-จ่ายแล้ว');
    },
    [mutateVault, showToast]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((item) => item.id !== id),
      }));
      showToast('ลบรายการรับ-จ่ายแล้ว');
    },
    [mutateVault, showToast]
  );

  // Cards (Credit & Debit)
  const saveCard = useCallback(
    (entry: Omit<CardItem, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = getTodayDateString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            cards: prev.cards.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, updatedAt: today } : item
            ),
          };
        }
        const created: CardItem = { ...entry, id: createId(), updatedAt: today };
        return { ...prev, cards: [created, ...prev.cards] };
      });
      showToast(entry.id ? 'อัปเดตข้อมูลบัตรแล้ว' : 'เพิ่มบัตรใหม่เข้าคลังแล้ว');
    },
    [mutateVault, showToast]
  );

  const deleteCard = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        cards: prev.cards.filter((item) => item.id !== id),
        subscriptions: prev.subscriptions.map((s) =>
          s.cardId === id ? { ...s, cardId: undefined } : s
        ),
        transactions: prev.transactions.map((t) =>
          t.cardId === id ? { ...t, cardId: undefined } : t
        ),
      }));
      showToast('ลบบัตรออกจากคลังแล้ว');
    },
    [mutateVault, showToast]
  );

  const addLinkedServiceToCard = useCallback(
    (cardId: string, name: string, note?: string) => {
      const clean = name.trim();
      if (!clean) return;
      const today = getTodayDateString();
      mutateVault((prev) => ({
        ...prev,
        cards: prev.cards.map((card) =>
          card.id === cardId
            ? {
                ...card,
                linkedServices: [
                  ...card.linkedServices,
                  { id: createId(), name: clean, note: note?.trim() || undefined, migrated: false },
                ],
                updatedAt: today,
              }
            : card
        ),
      }));
      showToast(`ผูกบริการ "${clean}" เข้ากับบัตรแล้ว`);
    },
    [mutateVault, showToast]
  );

  const removeLinkedServiceFromCard = useCallback(
    (cardId: string, serviceId: string) => {
      const today = getTodayDateString();
      mutateVault((prev) => ({
        ...prev,
        cards: prev.cards.map((card) =>
          card.id === cardId
            ? {
                ...card,
                linkedServices: card.linkedServices.filter((s) => s.id !== serviceId),
                updatedAt: today,
              }
            : card
        ),
      }));
      showToast('นำบริการออกจากบัตรแล้ว');
    },
    [mutateVault, showToast]
  );

  const toggleCardServiceMigrated = useCallback(
    (cardId: string, serviceId: string) => {
      mutateVault((prev) => ({
        ...prev,
        cards: prev.cards.map((card) =>
          card.id === cardId
            ? {
                ...card,
                linkedServices: card.linkedServices.map((s) =>
                  s.id === serviceId ? { ...s, migrated: !s.migrated } : s
                ),
              }
            : card
        ),
      }));
    },
    [mutateVault]
  );

  const migrateCardServices = useCallback(
    (fromCardId: string, toCardId: string) => {
      if (!fromCardId || !toCardId || fromCardId === toCardId) return;
      const today = getTodayDateString();
      mutateVault((prev) => {
        const fromCard = prev.cards.find((c) => c.id === fromCardId);
        const toCard = prev.cards.find((c) => c.id === toCardId);
        if (!fromCard || !toCard) return prev;

        const existingNames = new Set(
          toCard.linkedServices.map((s) => s.name.trim().toLowerCase())
        );
        const movedServices = fromCard.linkedServices
          .filter((s) => !existingNames.has(s.name.trim().toLowerCase()))
          .map((s) => ({ ...s, id: createId(), migrated: false }));

        return {
          ...prev,
          cards: prev.cards.map((c) => {
            if (c.id === toCardId) {
              return {
                ...c,
                linkedServices: [...c.linkedServices, ...movedServices],
                updatedAt: today,
              };
            }
            if (c.id === fromCardId) {
              return {
                ...c,
                linkedServices: c.linkedServices.map((s) => ({ ...s, migrated: true })),
                updatedAt: today,
              };
            }
            return c;
          }),
          subscriptions: prev.subscriptions.map((sub) =>
            sub.cardId === fromCardId
              ? {
                  ...sub,
                  cardId: toCardId,
                  paymentMethod: `${toCard.name} •${toCard.last4}`,
                  updatedAt: today,
                }
              : sub
          ),
        };
      });
      showToast('ย้ายบริการและบิลประจำทั้งหมดไปยังบัตรใหม่เรียบร้อยแล้ว');
    },
    [mutateVault, showToast]
  );

  // Subscriptions
  const saveSubscription = useCallback(
    (entry: Omit<SubscriptionItem, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = getTodayDateString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            subscriptions: prev.subscriptions.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, updatedAt: today } : item
            ),
          };
        }
        const created: SubscriptionItem = { ...entry, id: createId(), updatedAt: today };
        return { ...prev, subscriptions: [created, ...prev.subscriptions] };
      });
      showToast(entry.id ? 'อัปเดตวันครบกำหนดแล้ว' : 'เพิ่มรายการวันครบกำหนดแล้ว');
    },
    [mutateVault, showToast]
  );

  const deleteSubscription = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.filter((item) => item.id !== id),
      }));
      showToast('ลบรายการวันครบกำหนดแล้ว');
    },
    [mutateVault, showToast]
  );

  const markSubscriptionPaid = useCallback(
    (id: string, alsoRecordExpense: boolean) => {
      const today = getTodayDateString();
      const nowIso = new Date().toISOString();
      mutateVault((prev) => {
        const target = prev.subscriptions.find((s) => s.id === id);
        if (!target) return prev;

        const updatedSubs = prev.subscriptions.map((s) => {
          if (s.id !== id) return s;
          if (s.billingCycle === 'once') {
            return { ...s, active: false, updatedAt: today };
          }
          return {
            ...s,
            nextDueDate: advanceBillingDate(s.nextDueDate, s.billingCycle),
            updatedAt: today,
          };
        });

        let updatedTx = prev.transactions;
        if (alsoRecordExpense && target.amount > 0) {
          const newTx: TransactionItem = {
            id: createId(),
            type: 'expense',
            amount: target.amount,
            category: SUBSCRIPTION_CATEGORY_META[target.category].ledgerCategory,
            title: target.name,
            date: today,
            cardId: target.cardId,
            note: target.paymentMethod ? `ชำระผ่าน ${target.paymentMethod}` : 'บันทึกจากรอบบิลประจำ',
            createdAt: nowIso,
          };
          updatedTx = [newTx, ...prev.transactions];
        }

        return { ...prev, subscriptions: updatedSubs, transactions: updatedTx };
      });
      showToast(
        alsoRecordExpense
          ? 'เลื่อนรอบบิลถัดไปและบันทึกลงรายจ่ายเรียบร้อย'
          : 'เลื่อนวันครบกำหนดไปยังรอบถัดไปเรียบร้อย'
      );
    },
    [mutateVault, showToast]
  );

  // Bookmarks
  const saveBookmark = useCallback(
    (entry: Omit<BookmarkItem, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = getTodayDateString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            bookmarks: prev.bookmarks.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, updatedAt: today } : item
            ),
          };
        }
        const created: BookmarkItem = { ...entry, id: createId(), updatedAt: today };
        return { ...prev, bookmarks: [created, ...prev.bookmarks] };
      });
      showToast(entry.id ? 'อัปเดตลิงก์แล้ว' : 'เพิ่มบุ๊กมาร์กใหม่แล้ว');
    },
    [mutateVault, showToast]
  );

  const deleteBookmark = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.filter((item) => item.id !== id),
      }));
      showToast('ลบบุ๊กมาร์กแล้ว');
    },
    [mutateVault, showToast]
  );

  const togglePinBookmark = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.map((item) =>
          item.id === id ? { ...item, pinned: !item.pinned } : item
        ),
      }));
    },
    [mutateVault]
  );

  // Documents + Supabase Private Storage
  const uploadDocumentFile = useCallback(
    async (file: File) => {
      const user = authUserRef.current;
      if (user && supabase) {
        if (file.size > MAX_CLOUD_FILE_BYTES) {
          showToast('ไฟล์มีขนาดเกิน 10 MB กรุณาย่อไฟล์หรือใช้ลิงก์ Cloud Drive แทน');
          return null;
        }
        try {
          const uploaded = await uploadDocumentToStorage(user.id, createId(), file);
          if (uploaded) {
            showToast('อัปโหลดไฟล์ขึ้น Supabase Private Storage เรียบร้อย');
            return {
              storagePath: uploaded.storagePath,
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              fileSize: file.size,
            };
          }
        } catch {
          showToast('อัปโหลดขึ้น Storage ไม่สำเร็จ จะเก็บแบบ Local แทน (กรุณาตรวจ bucket kura-documents)');
        }
      }

      if (file.size > MAX_LOCAL_FILE_BYTES) {
        showToast('โหมด Local รองรับไฟล์สูงสุด 2 MB (เข้าสู่ระบบ Supabase เพื่ออัปโหลดได้สูงสุด 10 MB)');
        return null;
      }

      return new Promise<{
        dataUrl: string;
        fileName: string;
        mimeType: string;
        fileSize: number;
      } | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          resolve({
            dataUrl: typeof reader.result === 'string' ? reader.result : '',
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            fileSize: file.size,
          });
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    },
    [showToast]
  );

  const resolveDocumentUrl = useCallback(async (doc: DocumentItem): Promise<string | null> => {
    if (doc.dataUrl) return doc.dataUrl;
    if (doc.storagePath && supabase) {
      return getSignedDocumentUrl(doc.storagePath);
    }
    return doc.externalUrl || null;
  }, []);

  const saveDocument = useCallback(
    (entry: Omit<DocumentItem, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = getTodayDateString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            documents: prev.documents.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, updatedAt: today } : item
            ),
          };
        }
        const created: DocumentItem = { ...entry, id: createId(), updatedAt: today };
        return { ...prev, documents: [created, ...prev.documents] };
      });
      showToast(entry.id ? 'อัปเดตไฟล์เอกสารแล้ว' : 'เพิ่มเอกสารสำคัญแล้ว');
    },
    [mutateVault, showToast]
  );

  const deleteDocument = useCallback(
    (id: string) => {
      const target = data.documents.find((d) => d.id === id);
      if (target?.storagePath) {
        void deleteDocumentFromStorage(target.storagePath);
      }
      mutateVault((prev) => ({
        ...prev,
        documents: prev.documents.filter((item) => item.id !== id),
      }));
      showToast('ลบเอกสารแล้ว');
    },
    [data.documents, mutateVault, showToast]
  );

  // Notes
  const saveNote = useCallback(
    (entry: Omit<PrivateNote, 'id' | 'updatedAt'> & { id?: string }) => {
      const today = getTodayDateString();
      mutateVault((prev) => {
        if (entry.id) {
          return {
            ...prev,
            notes: prev.notes.map((item) =>
              item.id === entry.id ? { ...entry, id: entry.id, updatedAt: today } : item
            ),
          };
        }
        const created: PrivateNote = { ...entry, id: createId(), updatedAt: today };
        return { ...prev, notes: [created, ...prev.notes] };
      });
      showToast(entry.id ? 'อัปเดตบันทึกสำคัญแล้ว' : 'เพิ่มบันทึกสำคัญแล้ว');
    },
    [mutateVault, showToast]
  );

  const deleteNote = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        notes: prev.notes.filter((item) => item.id !== id),
      }));
      showToast('ลบบันทึกแล้ว');
    },
    [mutateVault, showToast]
  );

  const togglePinNote = useCallback(
    (id: string) => {
      mutateVault((prev) => ({
        ...prev,
        notes: prev.notes.map((item) =>
          item.id === id ? { ...item, pinned: !item.pinned } : item
        ),
      }));
    },
    [mutateVault]
  );

  const resetWithSampleData = useCallback(async () => {
    const sample = createSampleVaultData();
    setData(sample);
    await persistVault(sample, activePasscodeRef.current);
    showToast('โหลดข้อมูลตัวอย่างเรียบร้อยแล้ว');
  }, [persistVault, showToast]);

  const clearAllVaultData = useCallback(async () => {
    const empty = createEmptyVaultData();
    setData(empty);
    await persistVault(empty, activePasscodeRef.current);
    showToast('ล้างข้อมูลทั้งหมดเป็นคลังว่างเรียบร้อยแล้ว');
  }, [persistVault, showToast]);

  const exportBackupJson = useCallback((): string => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return raw;
    const fallback: StoredVaultEnvelope = {
      encrypted: false,
      data,
      updatedAt: new Date().toISOString(),
    };
    return JSON.stringify(fallback, null, 2);
  }, [data]);

  const importBackupJson = useCallback(
    async (
      rawJson: string,
      passcodeIfEncrypted?: string
    ): Promise<'unlocked' | 'needs_passcode'> => {
      const parsed = JSON.parse(rawJson) as StoredVaultEnvelope;
      if (parsed.encrypted) {
        if (!passcodeIfEncrypted) {
          return 'needs_passcode';
        }
        const plain = await decryptVaultJson(parsed, passcodeIfEncrypted);
        const importedData = normalizeVaultData(JSON.parse(plain) as Partial<VaultData>);
        activePasscodeRef.current = passcodeIfEncrypted;
        setData(importedData);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        setIsEncrypted(true);
        setIsLocked(false);
        if (authUserRef.current && supabase) {
          await pushEnvelopeToCloud(authUserRef.current, parsed);
        }
        showToast('นำเข้าข้อมูลสำรองที่เข้ารหัสสำเร็จ');
        return 'unlocked';
      } else {
        const normalized = normalizeVaultData(parsed.data);
        const nextEnv: StoredVaultEnvelope = {
          encrypted: false,
          data: normalized,
          updatedAt: new Date().toISOString(),
        };
        activePasscodeRef.current = null;
        setData(normalized);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEnv));
        setIsEncrypted(false);
        setIsLocked(false);
        if (authUserRef.current && supabase) {
          await pushEnvelopeToCloud(authUserRef.current, nextEnv);
        }
        showToast('นำเข้าข้อมูลสำรองสำเร็จ');
        return 'unlocked';
      }
    },
    [pushEnvelopeToCloud, showToast]
  );

  const exportLedgerCsv = useCallback((): string => {
    const header = ['วันที่', 'ประเภท', 'หมวดหมู่', 'รายการ', 'จำนวนเงิน (THB)', 'หมายเหตุ'];
    const rows = data.transactions.map((tx) => [
      tx.date,
      tx.type === 'income' ? 'รายรับ' : 'รายจ่าย',
      tx.category,
      `"${tx.title.replace(/"/g, '""')}"`,
      tx.amount.toString(),
      `"${(tx.note || '').replace(/"/g, '""')}"`,
    ]);
    return '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }, [data.transactions]);

  const copyToClipboard = useCallback(
    async (value: string, label: string, autoClear = false) => {
      try {
        await navigator.clipboard.writeText(value);
        if (autoClear) {
          showToast(`คัดลอก${label}แล้ว · ล้างคลิปบอร์ดอัตโนมัติใน 20 วินาที`);
          if (clipboardTimerRef.current) {
            window.clearTimeout(clipboardTimerRef.current);
          }
          clipboardTimerRef.current = window.setTimeout(() => {
            navigator.clipboard.writeText('').catch(() => {});
          }, 20000);
        } else {
          showToast(`คัดลอก${label}แล้ว`);
        }
      } catch {
        showToast('ไม่สามารถเข้าถึงคลิปบอร์ดได้ในขณะนี้');
      }
    },
    [showToast]
  );

  const value = useMemo<VaultContextValue>(
    () => ({
      isInitialized,
      isEncrypted,
      isLocked,
      theme,
      toggleTheme,
      authUser,
      authLoading,
      localGuestMode,
      enterLocalGuestMode,
      openAuthScreen,
      syncStatus,
      syncError,
      lastSyncedAt,
      signInWithUsername,
      signUpWithUsername,
      requestPasswordReset,
      signOut,
      syncNow,
      initializeVault,
      unlockVault,
      lockVault,
      enableOrChangePasscode,
      disablePasscode,
      resetWithSampleData,
      clearAllVaultData,
      data,
      updatePreferences,
      savePassword,
      deletePassword,
      togglePinPassword,
      saveAsset,
      deleteAsset,
      togglePinAsset,
      saveTransaction,
      deleteTransaction,
      saveCard,
      deleteCard,
      addLinkedServiceToCard,
      removeLinkedServiceFromCard,
      toggleCardServiceMigrated,
      migrateCardServices,
      saveSubscription,
      deleteSubscription,
      markSubscriptionPaid,
      saveBookmark,
      deleteBookmark,
      togglePinBookmark,
      saveDocument,
      deleteDocument,
      uploadDocumentFile,
      resolveDocumentUrl,
      saveNote,
      deleteNote,
      togglePinNote,
      exportBackupJson,
      importBackupJson,
      exportLedgerCsv,
      toastMessage,
      showToast,
      copyToClipboard,
      installPromptEvent,
      isStandalonePwa,
      triggerPwaInstall,
    }),
    [
      isInitialized,
      isEncrypted,
      isLocked,
      theme,
      toggleTheme,
      authUser,
      authLoading,
      localGuestMode,
      enterLocalGuestMode,
      openAuthScreen,
      syncStatus,
      syncError,
      lastSyncedAt,
      signInWithUsername,
      signUpWithUsername,
      requestPasswordReset,
      signOut,
      syncNow,
      initializeVault,
      unlockVault,
      lockVault,
      enableOrChangePasscode,
      disablePasscode,
      resetWithSampleData,
      clearAllVaultData,
      data,
      updatePreferences,
      savePassword,
      deletePassword,
      togglePinPassword,
      saveAsset,
      deleteAsset,
      togglePinAsset,
      saveTransaction,
      deleteTransaction,
      saveCard,
      deleteCard,
      addLinkedServiceToCard,
      removeLinkedServiceFromCard,
      toggleCardServiceMigrated,
      migrateCardServices,
      saveSubscription,
      deleteSubscription,
      markSubscriptionPaid,
      saveBookmark,
      deleteBookmark,
      togglePinBookmark,
      saveDocument,
      deleteDocument,
      uploadDocumentFile,
      resolveDocumentUrl,
      saveNote,
      deleteNote,
      togglePinNote,
      exportBackupJson,
      importBackupJson,
      exportLedgerCsv,
      toastMessage,
      showToast,
      copyToClipboard,
      installPromptEvent,
      isStandalonePwa,
      triggerPwaInstall,
    ]
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
};

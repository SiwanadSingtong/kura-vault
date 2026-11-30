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
import type {
  AssetItem,
  BookmarkItem,
  DocumentItem,
  PasswordEntry,
  PrivateNote,
  StoredVaultEnvelope,
  SubscriptionItem,
  TransactionItem,
  VaultData,
  VaultPreferences,
} from '../types/vault';
import {
  type BeforeInstallPromptEvent,
  VaultContext,
  type VaultContextValue,
} from './VaultContext';

const STORAGE_KEY = 'kura_personal_vault_v1';
const THEME_KEY = 'kura_theme_v1';

interface InitialVaultSnapshot {
  data: VaultData;
  isEncrypted: boolean;
  isLocked: boolean;
}

function loadInitialVaultSnapshot(): InitialVaultSnapshot {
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

export const VaultProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [initialSnapshot] = useState<InitialVaultSnapshot>(() => loadInitialVaultSnapshot());
  const [isInitialized, setIsInitialized] = useState<boolean>(true);
  const [isEncrypted, setIsEncrypted] = useState<boolean>(initialSnapshot.isEncrypted);
  const [isLocked, setIsLocked] = useState<boolean>(initialSnapshot.isLocked);
  const [data, setData] = useState<VaultData>(initialSnapshot.data);

  const activePasscodeRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const clipboardTimerRef = useRef<number | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(() => {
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
    }, 2800);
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

  const persistVault = useCallback(async (nextData: VaultData, passcode: string | null) => {
    const now = new Date().toISOString();
    try {
      if (passcode && passcode.trim().length > 0) {
        const encrypted = await encryptVaultJson(JSON.stringify(nextData), passcode);
        const envelope: StoredVaultEnvelope = {
          encrypted: true,
          ...encrypted,
          updatedAt: now,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
        setIsEncrypted(true);
      } else {
        const envelope: StoredVaultEnvelope = {
          encrypted: false,
          data: nextData,
          updatedAt: now,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
        setIsEncrypted(false);
      }
    } catch {
      showToast('พื้นที่จัดเก็บบนเบราว์เซอร์เต็ม กรุณาลดขนาดไฟล์แนบหรือสำรองข้อมูล');
    }
  }, [showToast]);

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

  // Subscriptions & Renewals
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
            note: target.paymentMethod ? `ชำระผ่าน ${target.paymentMethod}` : 'บันทึกจากรอบบิลประจำ',
            createdAt: nowIso,
          };
          updatedTx = [newTx, ...prev.transactions];
        }

        return {
          ...prev,
          subscriptions: updatedSubs,
          transactions: updatedTx,
        };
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

  // Documents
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
      mutateVault((prev) => ({
        ...prev,
        documents: prev.documents.filter((item) => item.id !== id),
      }));
      showToast('ลบเอกสารแล้ว');
    },
    [mutateVault, showToast]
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
        showToast('นำเข้าข้อมูลสำรองที่เข้ารหัสสำเร็จ');
        return 'unlocked';
      } else {
        const normalized = normalizeVaultData(parsed.data);
        activePasscodeRef.current = null;
        setData(normalized);
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...parsed, data: normalized }));
        setIsEncrypted(false);
        setIsLocked(false);
        showToast('นำเข้าข้อมูลสำรองสำเร็จ');
        return 'unlocked';
      }
    },
    [showToast]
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
      saveSubscription,
      deleteSubscription,
      markSubscriptionPaid,
      saveBookmark,
      deleteBookmark,
      togglePinBookmark,
      saveDocument,
      deleteDocument,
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
      saveSubscription,
      deleteSubscription,
      markSubscriptionPaid,
      saveBookmark,
      deleteBookmark,
      togglePinBookmark,
      saveDocument,
      deleteDocument,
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

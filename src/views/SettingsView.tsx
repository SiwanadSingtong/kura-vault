import {
  ArrowsClockwise,
  CloudCheck,
  CloudWarning,
  DownloadSimple,
  LockKey,
  ShieldCheck,
  SignIn,
  SignOut,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import React, { useRef, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { getTodayDateString } from '../lib/format';
import { isSupabaseConfigured, SUPABASE_URL } from '../lib/supabase';

export const SettingsView: React.FC = () => {
  const {
    data,
    isEncrypted,
    authUser,
    syncStatus,
    syncError,
    lastSyncedAt,
    syncNow,
    signOut,
    openAuthScreen,
    enableOrChangePasscode,
    disablePasscode,
    lockVault,
    updatePreferences,
    exportBackupJson,
    importBackupJson,
    resetWithSampleData,
    clearAllVaultData,
    showToast,
  } = useVault();

  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [passError, setPassError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingEncryptedJson, setPendingEncryptedJson] = useState<string | null>(null);
  const [importPasscode, setImportPasscode] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSavePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasscode.trim().length < 4) {
      setPassError('รหัสผ่านหลักต้องมีความยาวอย่างน้อย 4 ตัวอักษร');
      return;
    }
    if (newPasscode !== confirmPasscode) {
      setPassError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      return;
    }
    setPassError('');
    await enableOrChangePasscode(newPasscode);
    setNewPasscode('');
    setConfirmPasscode('');
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kura-backup-${getTodayDateString()}${isEncrypted ? '.encrypted' : ''}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ดาวน์โหลดไฟล์สำรองข้อมูลเรียบร้อยแล้ว');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const status = await importBackupJson(raw);
      if (status === 'needs_passcode') {
        setPendingEncryptedJson(raw);
      }
    } catch {
      showToast('ไฟล์สำรองข้อมูลไม่ถูกต้อง');
    } finally {
      e.target.value = '';
    }
  };

  const handleUnlockImportedBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncryptedJson || !importPasscode) return;
    try {
      await importBackupJson(pendingEncryptedJson, importPasscode);
      setPendingEncryptedJson(null);
      setImportPasscode('');
    } catch {
      showToast('รหัสผ่านของไฟล์สำรองไม่ถูกต้อง');
    }
  };

  return (
    <div className="space-y-6 animate-kura-enter max-w-3xl">
      <div>
        <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
          Account, Cloud Sync & Security
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">ตั้งค่า & สำรองข้อมูล</h1>
      </div>

      {/* 1. Supabase Account & Cloud Sync */}
      <section className="kura-card p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {syncStatus === 'error' ? (
                <CloudWarning size={18} weight="bold" className="text-[var(--pastel-rose-text)]" />
              ) : (
                <CloudCheck size={18} weight="bold" />
              )}
              <h2 className="text-base font-semibold">บัญชีผู้ใช้ & ซิงก์ข้อมูล Supabase</h2>
            </div>
            <p className="mt-1 text-xs font-mono-num text-[var(--text-muted)]">{SUPABASE_URL}</p>
          </div>

          <span
            className={`kura-badge ${
              authUser
                ? syncStatus === 'error'
                  ? 'kura-badge-danger'
                  : 'kura-badge-positive'
                : isSupabaseConfigured
                ? 'kura-badge-info'
                : 'kura-badge-warning'
            }`}
          >
            {authUser
              ? syncStatus === 'syncing'
                ? 'กำลังซิงก์...'
                : syncStatus === 'error'
                ? 'ซิงก์ไม่สำเร็จ'
                : 'ซิงก์ Cloud แล้ว'
              : isSupabaseConfigured
              ? 'ยังไม่เข้าสู่ระบบ'
              : 'รอใส่ Anon Key'}
          </span>
        </div>

        {authUser ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <div className="text-[var(--text-secondary)]">กำลังใช้งานในชื่อบัญชี</div>
                <div className="mt-0.5 text-sm font-semibold font-mono-num">
                  @{authUser.username}
                </div>
              </div>
              {lastSyncedAt && (
                <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  ซิงก์ล่าสุด: {new Date(lastSyncedAt).toLocaleString('th-TH')}
                </div>
              )}
            </div>

            {syncError && (
              <div className="rounded-lg bg-[var(--pastel-rose-bg)] text-[var(--pastel-rose-text)] px-3.5 py-2.5 text-xs">
                {syncError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void syncNow()}
                className="kura-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <ArrowsClockwise size={14} weight="bold" />
                ซิงก์ข้อมูลล่าสุดตอนนี้
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="kura-btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-1.5 text-[var(--pastel-rose-text)]"
              >
                <SignOut size={14} weight="bold" />
                ออกจากระบบ
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isSupabaseConfigured
                ? 'ขณะนี้คุณกำลังใช้งานในโหมด Local ชั่วคราว เข้าสู่ระบบหรือสมัครสมาชิกด้วย Username & Password เพื่อให้ข้อมูลซิงก์ข้ามคอมพิวเตอร์และมือถืออัตโนมัติ'
                : 'โปรเจคผูก URL กับ Supabase เรียบร้อยแล้ว เพียงนำค่า NEXT_PUBLIC_SUPABASE_ANON_KEY มาใส่ในไฟล์ .env และรัน supabase/schema.sql เพื่อเปิดระบบล็อกอินและซิงก์ข้ามเครื่อง'}
            </p>
            <button
              type="button"
              onClick={openAuthScreen}
              className="kura-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <SignIn size={14} weight="bold" />
              ไปหน้าเข้าสู่ระบบ / สมัครสมาชิก
            </button>
          </div>
        )}
      </section>

      {/* 2. Master Passcode & Encryption */}
      <section className="kura-card p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <LockKey size={18} weight="bold" />
              <h2 className="text-base font-semibold">รหัสผ่านล็อกคลัง (AES-256-GCM E2EE)</h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              เพิ่มการเข้ารหัสอีกชั้นก่อนบันทึกและก่อนส่งขึ้น Supabase (PBKDF2 120,000 รอบ) แม้แต่ในฐานข้อมูลก็ไม่สามารถเปิดอ่านรหัสผ่านหรือบันทึกของคุณได้
            </p>
          </div>
          <span
            className={`kura-badge ${
              isEncrypted ? 'kura-badge-positive' : 'kura-badge-neutral'
            }`}
          >
            <ShieldCheck size={13} weight="bold" />
            {isEncrypted ? 'เข้ารหัสแล้ว' : 'ยังไม่ตั้งรหัสล็อก'}
          </span>
        </div>

        <form onSubmit={handleSavePasscode} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              {isEncrypted ? 'รหัสล็อกคลังใหม่ / PIN' : 'ตั้งรหัสล็อกคลัง / PIN'}
            </label>
            <input
              type="password"
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              placeholder="อย่างน้อย 4 ตัวอักษร"
              className="kura-input font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              ยืนยันรหัสอีกครั้ง
            </label>
            <input
              type="password"
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder="กรอกซ้ำอีกครั้ง"
              className="kura-input font-mono-num"
            />
          </div>

          {passError && (
            <p className="sm:col-span-2 text-xs text-[var(--pastel-rose-text)]">{passError}</p>
          )}

          <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-1">
            <button type="submit" className="kura-btn-primary px-4 py-2 text-xs">
              {isEncrypted ? 'เปลี่ยนรหัสล็อกคลัง' : 'เปิดใช้งานการเข้ารหัส AES-256'}
            </button>

            {isEncrypted && (
              <>
                <button
                  type="button"
                  onClick={lockVault}
                  className="kura-btn-secondary px-3.5 py-2 text-xs"
                >
                  ทดสอบล็อกคลังตอนนี้
                </button>
                <button
                  type="button"
                  onClick={() => void disablePasscode()}
                  className="kura-btn-ghost px-3 py-2 text-xs text-[var(--pastel-rose-text)]"
                >
                  ยกเลิกการตั้งรหัสล็อก
                </button>
              </>
            )}
          </div>
        </form>

        {isEncrypted && (
          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-medium">ล็อกคลังอัตโนมัติเมื่อไม่ได้ใช้งาน</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                ป้องกันกรณีเปิดหน้าจอทิ้งไว้บนคอมพิวเตอร์หรือมือถือ
              </div>
            </div>
            <select
              value={data.preferences.autoLockMinutes}
              onChange={(e) => updatePreferences({ autoLockMinutes: Number(e.target.value) })}
              className="kura-input sm:w-44 text-xs"
            >
              <option value={5}>หลังจาก 5 นาที</option>
              <option value={15}>หลังจาก 15 นาที</option>
              <option value={30}>หลังจาก 30 นาที</option>
              <option value={0}>เมื่อรีเฟรช / ปิดแท็บเท่านั้น</option>
            </select>
          </div>
        )}
      </section>

      {/* 3. Backup & Restore */}
      <section className="kura-card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold">สำรองและกู้คืนข้อมูล (JSON Backup)</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            ส่งออกข้อมูลทั้งหมดเป็นไฟล์เดียวเพื่อเก็บสำรองส่วนตัว หรือนำเข้ากู้คืนได้ทุกเมื่อ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="kura-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <DownloadSimple size={15} weight="bold" />
            ส่งออกไฟล์สำรอง (.json)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="kura-btn-secondary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            <UploadSimple size={15} weight="bold" />
            นำเข้าไฟล์สำรอง
          </button>
        </div>

        {pendingEncryptedJson && (
          <form
            onSubmit={handleUnlockImportedBackup}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 space-y-3"
          >
            <div className="text-xs font-medium">
              ไฟล์สำรองนี้ถูกเข้ารหัสไว้ กรุณากรอกรหัสล็อกคลังของไฟล์เพื่อถอดรหัสและนำเข้าข้อมูล
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                required
                value={importPasscode}
                onChange={(e) => setImportPasscode(e.target.value)}
                placeholder="รหัสผ่านของไฟล์สำรอง..."
                className="kura-input font-mono-num"
              />
              <button type="submit" className="kura-btn-primary px-4 py-2 text-xs shrink-0">
                ถอดรหัสและนำเข้า
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 4. Data Management */}
      <section className="kura-card p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold">จัดการข้อมูลเริ่มต้น</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          คุณสามารถล้างข้อมูลตัวอย่างทั้งหมดเพื่อเริ่มคลังว่างของตัวเอง หรือโหลดข้อมูลตัวอย่างกลับมาทดสอบได้
        </p>

        {!confirmClear ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="kura-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 text-[var(--pastel-rose-text)]"
            >
              <Trash size={14} weight="bold" />
              ล้างข้อมูลทั้งหมด (เริ่มคลังว่าง)
            </button>
            <button
              type="button"
              onClick={() => void resetWithSampleData()}
              className="kura-btn-ghost px-3.5 py-2 text-xs"
            >
              รีเซ็ตกลับเป็นข้อมูลตัวอย่าง
            </button>
          </div>
        ) : (
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--pastel-rose-bg)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-[var(--pastel-rose-text)] font-medium">
              ยืนยันการล้างข้อมูลทุกหมวดหมู่ทั้งหมด?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await clearAllVaultData();
                  setConfirmClear(false);
                }}
                className="kura-btn-primary px-3.5 py-1.5 text-xs"
              >
                ยืนยันล้างทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="kura-btn-secondary px-3.5 py-1.5 text-xs"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

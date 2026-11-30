import { Eye, EyeSlash, LockKey, ShieldCheck } from '@phosphor-icons/react';
import React, { useState } from 'react';
import { useVault } from '../../context/VaultContext';

export const LockScreen: React.FC = () => {
  const { unlockVault, initializeVault } = useVault();
  const [passcode, setPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setLoading(true);
    setError('');
    const ok = await unlockVault(passcode);
    setLoading(false);
    if (!ok) {
      setError('รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
    } else {
      setPasscode('');
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-5 py-10 bg-[var(--bg-canvas)] pt-safe pb-safe">
      <div className="w-full max-w-sm kura-card p-7 sm:p-8 animate-kura-enter">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] flex items-center justify-center">
              <LockKey size={18} weight="bold" />
            </div>
            <div>
              <span className="font-editorial text-2xl leading-none tracking-tight block">
                KURA
              </span>
              <span className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                Encrypted Vault
              </span>
            </div>
          </div>
          <span className="kura-badge kura-badge-positive">
            <ShieldCheck size={13} weight="bold" />
            AES-256
          </span>
        </div>

        <h1 className="text-base font-semibold text-[var(--text-primary)]">
          ปลดล็อกคลังข้อมูลส่วนตัว
        </h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          ข้อมูลทั้งหมดถูกเข้ารหัสไว้บนอุปกรณ์ของคุณ กรอกรหัสผ่านหลักเพื่อเข้าถึงข้อมูล
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="vault-passcode" className="sr-only">
              รหัสผ่านหลัก
            </label>
            <div className="relative">
              <input
                id="vault-passcode"
                type={showPass ? 'text' : 'password'}
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (error) setError('');
                }}
                placeholder="กรอกรหัสผ่านหลัก / PIN..."
                autoFocus
                autoComplete="current-password"
                className="kura-input pr-10 font-mono-num"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPass ? <EyeSlash size={16} weight="bold" /> : <Eye size={16} weight="bold" />}
              </button>
            </div>
            {error && (
              <p className="mt-1.5 text-xs text-[var(--pastel-rose-text)]">{error}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !passcode.trim()}
            className="kura-btn-primary w-full py-2.5 text-sm disabled:opacity-50"
          >
            {loading ? 'กำลังถอดรหัส...' : 'ปลดล็อกเข้าใช้งาน'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--border-hairline)]">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            >
              ลืมรหัสผ่าน? รีเซ็ตและสร้างคลังข้อมูลใหม่
            </button>
          ) : (
            <div className="space-y-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">
                เนื่องจากระบบเข้ารหัสแบบ Zero-Knowledge หากรีเซ็ต ข้อมูลเดิมที่เข้ารหัสไว้จะถูกลบทั้งหมด
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => initializeVault('empty')}
                  className="kura-badge kura-badge-danger px-2.5 py-1 cursor-pointer"
                >
                  ยืนยันล้างข้อมูลใหม่
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-xs text-[var(--text-secondary)] px-2 py-1"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import {
  ArrowLeft,
  CheckCircle,
  CloudCheck,
  Eye,
  EyeSlash,
  Info,
  LockKey,
  Moon,
  Sun,
  UserCirclePlus,
  WarningCircle,
} from '@phosphor-icons/react';
import React, { useState } from 'react';
import { useVault } from '../../context/VaultContext';
import {
  isSupabaseConfigured,
  isSupabaseKeyMalformed,
  SUPABASE_URL,
  validateSignupUsername,
} from '../../lib/supabase';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthScreenProps {
  onContinueLocal?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onContinueLocal }) => {
  const { theme, toggleTheme, signInWithUsername, signUpWithUsername, requestPasswordReset } =
    useVault();

  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [seedSampleData, setSeedSampleData] = useState(true);
  const [showPass, setShowPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [signupSubmitted, setSignupSubmitted] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg('');
    setInfoMsg('');
    setSignupSubmitted(false);
    setPassword('');
    setConfirmPassword('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!username.trim() || !password) {
      setErrorMsg('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
      return;
    }

    if (!isSupabaseConfigured) {
      setErrorMsg(
        isSupabaseKeyMalformed
          ? 'ค่า VITE_SUPABASE_ANON_KEY ในไฟล์ .env ไม่ใช่ API Key ของ Supabase (ดูเหมือนจะเป็นรหัสผ่าน Database) กรุณาใช้ Publishable key (ขึ้นต้นด้วย sb_publishable_...) หรือ anon public key (ขึ้นต้นด้วย eyJ...) จาก Supabase -> Project Settings -> API Keys แล้วรีสตาร์ท npm run dev'
          : 'ยังไม่ได้ใส่ค่า VITE_SUPABASE_ANON_KEY ในไฟล์ .env ของโปรเจค กรุณานำคีย์จาก Supabase Dashboard มาใส่ก่อนเข้าสู่ระบบจริง'
      );
      return;
    }

    setLoading(true);
    const result = await signInWithUsername(username, password);
    setLoading(false);

    if (!result.ok) {
      setErrorMsg(result.error || 'เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบชื่อผู้ใช้หรือรหัสผ่าน');
    }
  };

  const signupUsernameCheck = validateSignupUsername(username);
  const showUsernameInlineError =
    mode === 'signup' && (signupSubmitted || username.trim().length > 0) && !signupUsernameCheck.ok;
  const signupUsernameError = showUsernameInlineError ? signupUsernameCheck.error : '';

  const showPasswordInlineError =
    mode === 'signup' && (signupSubmitted || password.length > 0) && password.length < 6;
  const signupPasswordError = showPasswordInlineError
    ? password.length === 0
      ? 'กรุณาระบุรหัสผ่าน'
      : 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร'
    : '';

  const showConfirmInlineError =
    mode === 'signup' &&
    (signupSubmitted || confirmPassword.length > 0) &&
    (confirmPassword.length === 0 || password !== confirmPassword);
  const signupConfirmError = showConfirmInlineError
    ? confirmPassword.length === 0
      ? 'กรุณายืนยันรหัสผ่านอีกครั้ง'
      : 'รหัสผ่านทั้งสองช่องไม่ตรงกัน'
    : '';

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupSubmitted(true);
    setErrorMsg('');
    setInfoMsg('');

    if (!signupUsernameCheck.ok) {
      setErrorMsg(signupUsernameCheck.error || 'กรุณาตรวจสอบ Username ที่ระบุ');
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        password.length === 0
          ? 'กรุณาระบุรหัสผ่าน'
          : 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร'
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    if (!isSupabaseConfigured) {
      setErrorMsg(
        isSupabaseKeyMalformed
          ? 'ค่า VITE_SUPABASE_ANON_KEY ในไฟล์ .env ไม่ใช่ API Key ของ Supabase (ดูเหมือนจะเป็นรหัสผ่าน Database) กรุณาใช้ Publishable key (ขึ้นต้นด้วย sb_publishable_...) หรือ anon public key (ขึ้นต้นด้วย eyJ...) จาก Supabase -> Project Settings -> API Keys แล้วรีสตาร์ท npm run dev'
          : 'ยังไม่ได้ใส่ค่า VITE_SUPABASE_ANON_KEY ในไฟล์ .env ของโปรเจค กรุณานำคีย์จาก Supabase Dashboard มาใส่ก่อนสมัครสมาชิกจริง'
      );
      return;
    }

    setLoading(true);
    const result = await signUpWithUsername(username, password, seedSampleData);
    setLoading(false);

    if (!result.ok) {
      setErrorMsg(result.error || 'ไม่สามารถสมัครสมาชิกได้ในขณะนี้');
    } else if (result.notice) {
      setInfoMsg(result.notice);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!username.trim()) {
      setErrorMsg('กรุณากรอก Username หรืออีเมลของบัญชีที่ต้องการกู้คืน');
      return;
    }

    setLoading(true);
    const result = await requestPasswordReset(username);
    setLoading(false);

    if (!result.ok) {
      setErrorMsg(result.error || 'ไม่สามารถดำเนินการได้');
    } else {
      setInfoMsg(
        result.notice ||
          `บันทึกคำขอกู้คืนสำหรับ "${username.trim()}" ไว้แล้ว — ระบบรีเซ็ตรหัสผ่านอัตโนมัติกำลังเตรียมเชื่อมต่อวิธีที่คุณจะเลือกในขั้นตอนถัดไป`
      );
    }
  };

  const projectHost = SUPABASE_URL.replace(/^https?:\/\//, '');

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4 sm:px-6 pb-8 pt-[calc(1.75rem+env(safe-area-inset-top,0px))] sm:pt-[calc(2.75rem+env(safe-area-inset-top,0px))]">
      {/* Top Bar */}
      <header className="mx-auto w-full max-w-5xl flex items-center justify-between py-1">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-[7px] bg-[var(--text-primary)] text-[var(--text-inverse)] flex items-center justify-center font-editorial text-lg leading-none">
            K
          </div>
          <div>
            <div className="font-editorial text-2xl leading-none tracking-tight">KURA</div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)] mt-0.5">
              Personal Web Vault
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden sm:inline-flex kura-badge ${
              isSupabaseConfigured ? 'kura-badge-positive' : 'kura-badge-warning'
            }`}
          >
            <CloudCheck size={13} weight="bold" />
            {isSupabaseConfigured ? 'Supabase Connected' : 'Waiting for Anon Key'}
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="สลับโหมดสว่าง/มืด"
            className="kura-btn-secondary h-9 w-9 flex items-center justify-center"
          >
            {theme === 'dark' ? <Sun size={17} weight="bold" /> : <Moon size={17} weight="bold" />}
          </button>
        </div>
      </header>

      {/* Main Auth Card */}
      <main className="mx-auto w-full max-w-[430px] my-8 animate-kura-enter">
        <div className="kura-card p-6 sm:p-8 space-y-6">
          {/* Missing Key Helper Banner */}
          {!isSupabaseConfigured && (
            <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3.5 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Info size={15} weight="bold" className="text-[var(--pastel-slate-text)] shrink-0" />
                <span>เชื่อมต่อโปรเจค {projectHost} แล้ว</span>
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                วางค่า <code className="font-mono-num text-[var(--text-primary)]">VITE_SUPABASE_ANON_KEY</code>{' '}
                ลงในไฟล์ <code className="font-mono-num text-[var(--text-primary)]">.env</code>{' '}
                เพื่อเปิดใช้งานระบบสมัครสมาชิก ล็อกอิน และซิงก์ข้อมูลจริง
              </p>
            </div>
          )}

          {/* Mode Tabs (Login / Signup) */}
          {mode !== 'forgot' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    mode === 'signup'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  สมัครสมาชิกใหม่
                </button>
              </div>

              <div>
                <h1 className="text-xl font-semibold tracking-tight">
                  {mode === 'login' ? 'ยินดีต้อนรับกลับสู่ KURA' : 'สร้างคลังข้อมูลส่วนตัว'}
                </h1>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {mode === 'login'
                    ? 'กรอก Username และรหัสผ่านเพื่อเข้าถึงข้อมูลและซิงก์ข้ามอุปกรณ์'
                    : 'ตั้ง Username และรหัสผ่าน เพื่อเริ่มเก็บข้อมูลส่วนตัวบน Cloud'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft size={14} weight="bold" />
                กลับไปหน้าเข้าสู่ระบบ
              </button>
              <div>
                <h1 className="text-xl font-semibold tracking-tight">ลืมรหัสผ่าน</h1>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                  ระบุ Username ของบัญชีที่ต้องการกู้คืน หน้านี้เตรียมโครงสร้างไว้รองรับระบบรีเซ็ตรหัสผ่านที่จะกำหนดเพิ่มเติมภายหลังครับ
                </p>
              </div>
            </div>
          )}

          {/* Error / Info Alerts */}
          {errorMsg && (
            <div className="rounded-lg bg-[var(--pastel-rose-bg)] text-[var(--pastel-rose-text)] px-3.5 py-2.5 text-xs flex items-start gap-2 leading-relaxed">
              <WarningCircle size={16} weight="bold" className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="rounded-lg bg-[var(--pastel-sage-bg)] text-[var(--pastel-sage-text)] px-3.5 py-2.5 text-xs flex items-start gap-2 leading-relaxed">
              <CheckCircle size={16} weight="bold" className="shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="kura-login-user"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Username
                </label>
                <input
                  id="kura-login-user"
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอก Username ของคุณ"
                  className="kura-input font-mono-num"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="kura-login-pass"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    รหัสผ่าน
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="kura-login-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่าน"
                    className="kura-input pr-10 font-mono-num"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {showPass ? (
                      <EyeSlash size={16} weight="bold" />
                    ) : (
                      <Eye size={16} weight="bold" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="kura-btn-primary w-full py-2.5 text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <LockKey size={16} weight="bold" />
                {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
              </button>
            </form>
          )}

          {/* SIGNUP FORM */}
          {mode === 'signup' && (
            <form onSubmit={handleSignupSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="kura-signup-user"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  ตั้ง Username
                </label>
                <input
                  id="kura-signup-user"
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="เช่น samurai, myvault01"
                  className={`kura-input font-mono-num ${
                    signupUsernameError ? '!border-[var(--pastel-rose-text)]' : ''
                  }`}
                />
                {signupUsernameError ? (
                  <p className="mt-1.5 text-[11.5px] text-[var(--pastel-rose-text)]">
                    {signupUsernameError}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    ใช้ภาษาอังกฤษ ตัวเลข จุด (.) หรือขีดล่าง (_) อย่างน้อย 3 ตัวอักษร
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="kura-signup-pass"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  ตั้งรหัสผ่าน (อย่างน้อย 6 ตัวอักษร)
                </label>
                <div className="relative">
                  <input
                    id="kura-signup-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="ตั้งรหัสผ่านของคุณ"
                    className={`kura-input pr-10 font-mono-num ${
                      signupPasswordError ? '!border-[var(--pastel-rose-text)]' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="แสดงหรือซ่อนรหัสผ่าน"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {showPass ? (
                      <EyeSlash size={16} weight="bold" />
                    ) : (
                      <Eye size={16} weight="bold" />
                    )}
                  </button>
                </div>
                {signupPasswordError && (
                  <p className="mt-1.5 text-[11.5px] text-[var(--pastel-rose-text)]">
                    {signupPasswordError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="kura-signup-confirm"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  ยืนยันรหัสผ่านอีกครั้ง
                </label>
                <input
                  id="kura-signup-confirm"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านซ้ำอีกครั้ง"
                  className={`kura-input font-mono-num ${
                    signupConfirmError ? '!border-[var(--pastel-rose-text)]' : ''
                  }`}
                />
                {signupConfirmError && (
                  <p className="mt-1.5 text-[11.5px] text-[var(--pastel-rose-text)]">
                    {signupConfirmError}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={seedSampleData}
                  onChange={(e) => setSeedSampleData(e.target.checked)}
                />
                ใส่ข้อมูลตัวอย่างเริ่มต้นให้ดูเป็นแนวทาง (ลบออกทีหลังได้)
              </label>

              <button
                type="submit"
                disabled={loading}
                className="kura-btn-primary w-full py-2.5 text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <UserCirclePlus size={16} weight="bold" />
                {loading ? 'กำลังสร้างบัญชี...' : 'สมัครสมาชิกและเข้าใช้งาน'}
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD FORM (Placeholder ready for chosen reset flow) */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="kura-forgot-user"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Username ของบัญชีที่ลืมรหัสผ่าน
                </label>
                <input
                  id="kura-forgot-user"
                  type="text"
                  required
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอก Username หรืออีเมลที่ใช้สมัคร"
                  className="kura-input font-mono-num"
                />
              </div>

              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--text-secondary)] space-y-1 leading-relaxed">
                <div className="font-medium text-[var(--text-primary)]">
                  ตัวเลือกการรีเซ็ตรหัสผ่าน (รองรับการต่อยอด)
                </div>
                <p>
                  • รองรับการเชื่อม Recovery Key / รหัสกู้คืนส่วนตัว หรือยืนยันผ่านอีเมลในภายหลัง
                </p>
                <p>• กรณีใช้งานส่วนตัว สามารถรีเซ็ตรหัสผ่านโดยตรงผ่านหน้า Supabase Dashboard ได้เช่นกัน</p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="kura-btn-primary w-full py-2.5 text-sm disabled:opacity-50"
              >
                {loading ? 'กำลังตรวจสอบ...' : 'ส่งคำขอรีเซ็ตรหัสผ่าน'}
              </button>
            </form>
          )}

          {/* Optional Local Preview Escape Hatch */}
          {onContinueLocal && (
            <div className="pt-4 border-t border-[var(--border-hairline)] text-center">
              <button
                type="button"
                onClick={onContinueLocal}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-4"
              >
                {isSupabaseConfigured
                  ? 'ใช้งานโหมดออฟไลน์บนเครื่องนี้ชั่วคราว (ไม่ซิงก์ Cloud)'
                  : 'เข้าดูหน้าเว็บในโหมด Local ชั่วคราวก่อนใส่คีย์'}
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="mx-auto w-full max-w-5xl text-center text-[11px] text-[var(--text-muted)]">
        KURA Personal Vault · End-to-End AES-256 Encryption Ready · Powered by Supabase
      </footer>
    </div>
  );
};

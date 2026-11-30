import {
  ArrowClockwise,
  ArrowSquareOut,
  Copy,
  Eye,
  EyeSlash,
  Key,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  PushPin,
  Trash,
} from '@phosphor-icons/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { ViewModeToggle } from '../components/ui/ViewModeToggle';
import { useVault } from '../context/VaultContext';
import { evaluatePasswordStrength, generateSecurePassword } from '../lib/crypto';
import { PASSWORD_CATEGORY_META } from '../lib/format';
import { useHotkeyN } from '../lib/useHotkeyN';
import type { PasswordCategory, PasswordEntry, ViewMode } from '../types/vault';

interface PasswordsViewProps {
  autoOpenNew?: boolean;
  onConsumedAutoOpen?: () => void;
}

export const PasswordsView: React.FC<PasswordsViewProps> = ({
  autoOpenNew,
  onConsumedAutoOpen,
}) => {
  const { data, savePassword, deletePassword, togglePinPassword, copyToClipboard } = useVault();

  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PasswordCategory | 'all' | 'weak'>('all');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState<boolean>(() => Boolean(autoOpenNew));
  const [editingEntry, setEditingEntry] = useState<PasswordEntry | null>(null);
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState<string>(() =>
    autoOpenNew
      ? generateSecurePassword({
          length: 18,
          uppercase: true,
          lowercase: true,
          numbers: true,
          symbols: true,
        })
      : ''
  );
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<PasswordCategory>('banking');
  const [notes, setNotes] = useState('');
  const [pinned, setPinned] = useState(false);
  const [showFormPassword, setShowFormPassword] = useState(true);

  // Generator options
  const [genLength, setGenLength] = useState(18);
  const [genUpper, setGenUpper] = useState(true);
  const [genNumbers, setGenNumbers] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);

  const openCreateModal = useCallback(() => {
    setEditingEntry(null);
    setTitle('');
    setUsername('');
    setPassword(
      generateSecurePassword({
        length: 18,
        uppercase: true,
        lowercase: true,
        numbers: true,
        symbols: true,
      })
    );
    setUrl('');
    setCategory('banking');
    setNotes('');
    setPinned(false);
    setShowFormPassword(true);
    setModalOpen(true);
  }, []);

  useHotkeyN(!modalOpen, openCreateModal);

  useEffect(() => {
    if (autoOpenNew) {
      onConsumedAutoOpen?.();
    }
  }, [autoOpenNew, onConsumedAutoOpen]);

  const openEditModal = (entry: PasswordEntry) => {
    setEditingEntry(entry);
    setTitle(entry.title);
    setUsername(entry.username);
    setPassword(entry.password);
    setUrl(entry.url || '');
    setCategory(entry.category);
    setNotes(entry.notes || '');
    setPinned(Boolean(entry.pinned));
    setShowFormPassword(false);
    setModalOpen(true);
  };

  const handleRegenerate = () => {
    const next = generateSecurePassword({
      length: genLength,
      uppercase: genUpper,
      lowercase: true,
      numbers: genNumbers,
      symbols: genSymbols,
    });
    setPassword(next);
    setShowFormPassword(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !password) return;
    savePassword({
      id: editingEntry?.id,
      title: title.trim(),
      username: username.trim(),
      password,
      url: url.trim() || undefined,
      category,
      notes: notes.trim() || undefined,
      pinned,
    });
    setModalOpen(false);
  };

  const weakCount = useMemo(
    () => data.passwords.filter((p) => evaluatePasswordStrength(p.password).score <= 2).length,
    [data.passwords]
  );

  const filteredPasswords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.passwords]
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
      .filter((item) => {
        if (categoryFilter === 'weak') {
          if (evaluatePasswordStrength(item.password).score > 2) return false;
        } else if (categoryFilter !== 'all' && item.category !== categoryFilter) {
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
  }, [data.passwords, search, categoryFilter]);

  const formStrength = evaluatePasswordStrength(password);

  return (
    <div className="space-y-5 animate-kura-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
            Credentials & Secrets
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">รหัสผ่าน & บัญชีสำคัญ</h1>
        </div>
        <div className="flex items-center gap-2">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button
            type="button"
            onClick={openCreateModal}
            className="kura-btn-primary px-4 py-2 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            เพิ่มรหัสผ่านใหม่
            <kbd className="hidden lg:inline-block ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono-num">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Search & Filter Strip */}
      <div className="space-y-3">
        <div className="relative">
          <MagnifyingGlass
            size={16}
            weight="bold"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อบริการ, อีเมล, ชื่อผู้ใช้ หรือหมายเหตุ..."
            className="kura-input pl-9"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 border transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
            }`}
          >
            ทั้งหมด ({data.passwords.length})
          </button>

          {weakCount > 0 && (
            <button
              type="button"
              onClick={() => setCategoryFilter('weak')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 border transition-colors ${
                categoryFilter === 'weak'
                  ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                  : 'bg-[var(--pastel-ochre-bg)] text-[var(--pastel-ochre-text)] border-transparent'
              }`}
            >
              ควรเปลี่ยนรหัส ({weakCount})
            </button>
          )}

          {(Object.keys(PASSWORD_CATEGORY_META) as PasswordCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 border transition-colors ${
                categoryFilter === cat
                  ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {PASSWORD_CATEGORY_META[cat].label}
            </button>
          ))}
        </div>
      </div>

      {/* Password List */}
      {filteredPasswords.length === 0 ? (
        <div className="kura-card p-10 text-center space-y-3">
          <Key size={28} className="mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-medium">ไม่พบรายการรหัสผ่าน</div>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            {data.passwords.length === 0
              ? 'เก็บรหัสผ่านธนาคาร อีเมล Wi-Fi และบัญชีสำคัญไว้ในที่เดียว พร้อมระบบสุ่มรหัสผ่านปลอดภัยสูง'
              : 'ลองเปลี่ยนคำค้นหาหรือตัวกรองหมวดหมู่'}
          </p>
          {data.passwords.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="kura-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Plus size={14} weight="bold" />
              บันทึกรหัสผ่านแรก
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Minimalist Table View */}
          {viewMode === 'table' && (
            <div className="hidden md:block kura-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 px-4 font-semibold">บริการ / บัญชี</th>
                      <th className="py-2.5 px-3 font-semibold">ชื่อผู้ใช้ / อีเมล</th>
                      <th className="py-2.5 px-3 font-semibold">รหัสผ่าน</th>
                      <th className="py-2.5 px-3 font-semibold">หมวดหมู่</th>
                      <th className="py-2.5 px-3 font-semibold">ความปลอดภัย</th>
                      <th className="py-2.5 px-4 font-semibold text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                    {filteredPasswords.map((item) => {
                      const catMeta = PASSWORD_CATEGORY_META[item.category];
                      const strength = evaluatePasswordStrength(item.password);
                      const isRevealed = Boolean(revealedIds[item.id]);

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-[var(--text-primary)]">
                              {item.title}
                            </div>
                            {item.notes && (
                              <div className="text-xs text-[var(--text-muted)] truncate max-w-xs">
                                {item.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {item.username ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void copyToClipboard(item.username, `ชื่อผู้ใช้ ${item.title}`)
                                }
                                title="คลิกเพื่อคัดลอกชื่อผู้ใช้"
                                className="inline-flex items-center gap-1.5 font-mono-num text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] max-w-[190px]"
                              >
                                <span className="truncate">{item.username}</span>
                                <Copy size={12} weight="bold" className="shrink-0 opacity-60" />
                              </button>
                            ) : (
                              <span className="text-xs text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-mono-num text-xs text-[var(--text-primary)] w-28 truncate inline-block select-all">
                                {isRevealed ? item.password : '••••••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedIds((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                aria-label="แสดงหรือซ่อนรหัสผ่าน"
                                className="kura-btn-ghost p-1"
                              >
                                {isRevealed ? (
                                  <EyeSlash size={14} weight="bold" />
                                ) : (
                                  <Eye size={14} weight="bold" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void copyToClipboard(
                                    item.password,
                                    `รหัสผ่าน ${item.title}`,
                                    true
                                  )
                                }
                                className="kura-btn-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1"
                              >
                                <Copy size={12} weight="bold" />
                                คัดลอก
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span className={`kura-badge kura-badge-${catMeta.badgeTone}`}>
                              {catMeta.label}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className={`kura-badge kura-badge-${strength.tone}`}>
                              {strength.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => togglePinPassword(item.id)}
                                title={item.pinned ? 'ปักหมุดอยู่' : 'ปักหมุดไว้หน้าแรก'}
                                className={`kura-btn-ghost p-1.5 ${
                                  item.pinned ? 'text-[var(--text-primary)]' : ''
                                }`}
                              >
                                <PushPin size={14} weight={item.pinned ? 'fill' : 'regular'} />
                              </button>
                              {item.url && (
                                <a
                                  href={
                                    item.url.startsWith('http') ? item.url : `https://${item.url}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="เปิดเว็บไซต์"
                                  className="kura-btn-ghost p-1.5"
                                >
                                  <ArrowSquareOut size={14} weight="bold" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                aria-label={`แก้ไข ${item.title}`}
                                className="kura-btn-ghost p-1.5"
                              >
                                <PencilSimple size={14} weight="bold" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deletePassword(item.id)}
                                aria-label={`ลบ ${item.title}`}
                                className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                              >
                                <Trash size={14} weight="bold" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Grid View (Desktop when toggled OR Mobile responsive) */}
          <div
            className={`${
              viewMode === 'table' ? 'grid md:hidden' : 'grid'
            } grid-cols-1 md:grid-cols-2 gap-3.5`}
          >
            {filteredPasswords.map((item) => {
              const catMeta = PASSWORD_CATEGORY_META[item.category];
              const strength = evaluatePasswordStrength(item.password);
              const isRevealed = Boolean(revealedIds[item.id]);

              return (
                <article
                  key={item.id}
                  className="kura-card kura-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-semibold tracking-tight truncate">
                            {item.title}
                          </h2>
                          <span className={`kura-badge kura-badge-${catMeta.badgeTone}`}>
                            {catMeta.label}
                          </span>
                        </div>
                        {item.username && (
                          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                            <span className="font-mono-num truncate">{item.username}</span>
                            <button
                              type="button"
                              onClick={() =>
                                void copyToClipboard(item.username, `ชื่อผู้ใช้ ${item.title}`)
                              }
                              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2 shrink-0"
                            >
                              คัดลอก
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => togglePinPassword(item.id)}
                        aria-label={item.pinned ? 'เลิกปักหมุด' : 'ปักหมุดไว้หน้าแรก'}
                        className={`p-1.5 rounded-md transition-colors ${
                          item.pinned
                            ? 'text-[var(--text-primary)] bg-[var(--bg-active)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <PushPin size={15} weight={item.pinned ? 'fill' : 'regular'} />
                      </button>
                    </div>

                    <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs tracking-wider truncate select-all">
                        {isRevealed ? item.password : '••••••••••••••••'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          aria-label={isRevealed ? 'ซ่อนรหัสผ่าน' : 'ดูรหัสผ่าน'}
                          className="kura-btn-ghost p-1.5"
                        >
                          {isRevealed ? (
                            <EyeSlash size={15} weight="bold" />
                          ) : (
                            <Eye size={15} weight="bold" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard(item.password, `รหัสผ่าน ${item.title}`, true)
                          }
                          className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                        >
                          <Copy size={13} weight="bold" />
                          คัดลอก
                        </button>
                      </div>
                    </div>

                    {item.notes && (
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {item.notes}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                    <span className={`kura-badge kura-badge-${strength.tone}`}>
                      ความปลอดภัย: {strength.label}
                    </span>

                    <div className="flex items-center gap-1">
                      {item.url && (
                        <a
                          href={item.url.startsWith('http') ? item.url : `https://${item.url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`เปิดเว็บไซต์ ${item.title}`}
                          className="kura-btn-ghost p-1.5"
                        >
                          <ArrowSquareOut size={15} weight="bold" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`แก้ไข ${item.title}`}
                        className="kura-btn-ghost p-1.5"
                      >
                        <PencilSimple size={15} weight="bold" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePassword(item.id)}
                        aria-label={`ลบ ${item.title}`}
                        className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                      >
                        <Trash size={15} weight="bold" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Password Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEntry ? 'แก้ไขข้อมูลรหัสผ่าน' : 'เก็บรหัสผ่านใหม่'}
        subtitle="รหัสผ่านที่บันทึกจะถูกจัดเก็บในคลังข้อมูลส่วนตัวบนอุปกรณ์ของคุณ"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ชื่อบริการ / บัญชี *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น K PLUS, Gmail, Wi-Fi บ้าน"
                className="kura-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                หมวดหมู่
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PasswordCategory)}
                className="kura-input"
              >
                {(Object.keys(PASSWORD_CATEGORY_META) as PasswordCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {PASSWORD_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              ชื่อผู้ใช้ / อีเมล / เบอร์โทรศัพท์
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="username หรือ email@domain.com"
              className="kura-input font-mono-num"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                รหัสผ่าน / PIN *
              </label>
              <span className={`kura-badge kura-badge-${formStrength.tone}`}>
                {formStrength.label}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showFormPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="kura-input pr-9 font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => setShowFormPassword((v) => !v)}
                  aria-label="แสดงหรือซ่อนรหัสผ่าน"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
                >
                  {showFormPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleRegenerate}
                className="kura-btn-secondary px-3 py-2.5 text-xs inline-flex items-center gap-1.5 shrink-0"
                title="สุ่มรหัสผ่านใหม่"
              >
                <ArrowClockwise size={14} weight="bold" />
                สุ่มรหัส
              </button>
            </div>

            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">ความยาวรหัสสุ่ม</span>
                <span className="font-mono-num font-semibold">{genLength} ตัวอักษร</span>
              </div>
              <input
                type="range"
                min={8}
                max={32}
                value={genLength}
                onChange={(e) => {
                  const len = Number(e.target.value);
                  setGenLength(len);
                  setPassword(
                    generateSecurePassword({
                      length: len,
                      uppercase: genUpper,
                      lowercase: true,
                      numbers: genNumbers,
                      symbols: genSymbols,
                    })
                  );
                }}
                className="w-full accent-[var(--text-primary)]"
              />
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={genUpper}
                    onChange={(e) => setGenUpper(e.target.checked)}
                  />
                  A-Z ตัวพิมพ์ใหญ่
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={genNumbers}
                    onChange={(e) => setGenNumbers(e.target.checked)}
                  />
                  0-9 ตัวเลข
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={genSymbols}
                    onChange={(e) => setGenSymbols(e.target.checked)}
                  />
                  !@#$ อักขระพิเศษ
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              เว็บไซต์ URL (ถ้ามี)
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              autoCapitalize="none"
              placeholder="https://..."
              className="kura-input font-mono-num text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              บันทึกเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="เช่น ผูก 2FA ไว้กับเบอร์หลัก, คำถามกันลืม..."
              className="kura-input"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
            />
            ปักหมุดไว้ในหน้าภาพรวมเพื่อกดคัดลอกด่วน
          </label>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              {editingEntry ? 'บันทึกการแก้ไข' : 'บันทึกรหัสผ่าน'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

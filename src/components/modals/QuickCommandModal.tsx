import {
  ArrowRight,
  ArrowSquareOut,
  Bank,
  BookmarkSimple,
  CalendarCheck,
  Copy,
  CreditCard,
  FileText,
  Key,
  MagnifyingGlass,
  NoteBlank,
  Receipt,
  X,
} from '@phosphor-icons/react';
import React, { useEffect, useMemo, useState } from 'react';
import { useVault } from '../../context/VaultContext';
import { formatCurrency, formatThaiDate, getDomainFromUrl } from '../../lib/format';
import type { NavTab } from '../../types/vault';

interface QuickCommandModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
}

export const QuickCommandModal: React.FC<QuickCommandModalProps> = ({
  open,
  onClose,
  onNavigate,
}) => {
  const { data, copyToClipboard } = useVault();
  const [query, setQuery] = useState('');

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuery('');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        passwords: data.passwords.slice(0, 3),
        cards: data.cards.slice(0, 2),
        subscriptions: data.subscriptions.filter((s) => s.active).slice(0, 2),
        bookmarks: data.bookmarks.slice(0, 2),
        documents: data.documents.slice(0, 2),
        assets: data.assets.slice(0, 2),
        notes: data.notes.slice(0, 2),
        transactions: data.transactions.slice(0, 2),
      };
    }
    return {
      passwords: data.passwords
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.username.toLowerCase().includes(q) ||
            (p.notes || '').toLowerCase().includes(q)
        )
        .slice(0, 5),
      cards: data.cards
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.bankName.toLowerCase().includes(q) ||
            c.last4.includes(q) ||
            c.linkedServices.some((s) => s.name.toLowerCase().includes(q))
        )
        .slice(0, 4),
      subscriptions: data.subscriptions
        .filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.paymentMethod || '').toLowerCase().includes(q) ||
            (s.notes || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      bookmarks: data.bookmarks
        .filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.url.toLowerCase().includes(q) ||
            (b.tags || []).some((t) => t.toLowerCase().includes(q))
        )
        .slice(0, 4),
      documents: data.documents
        .filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            (d.fileName || '').toLowerCase().includes(q) ||
            (d.notes || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      assets: data.assets
        .filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            (a.institutionOrLocation || '').toLowerCase().includes(q) ||
            (a.identifier || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      notes: data.notes
        .filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            (n.quickCopyValue || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      transactions: data.transactions
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.note || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [query, data]);

  if (!open) return null;

  const totalCount =
    results.passwords.length +
    results.cards.length +
    results.subscriptions.length +
    results.bookmarks.length +
    results.documents.length +
    results.assets.length +
    results.notes.length +
    results.transactions.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="ค้นหาด่วนในคลังข้อมูล"
    >
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={handleClose}
      />

      <div className="relative z-10 w-full max-w-xl rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden animate-kura-enter">
        <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-4 py-3">
          <MagnifyingGlass size={18} weight="bold" className="text-[var(--text-muted)] shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหารหัสผ่าน, วันครบกำหนด, บุ๊กมาร์ก, เอกสาร, ทรัพย์สิน, รายรับ-จ่าย..."
            autoFocus
            enterKeyHint="search"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            className="kura-btn-ghost p-1 text-[var(--text-muted)]"
            aria-label="ปิดการค้นหา"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="sheet-scroll max-h-[65dvh] p-2 space-y-3">
          {totalCount === 0 && (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              ไม่พบรายการที่ตรงกับ "{query}"
            </div>
          )}

          {results.passwords.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                รหัสผ่าน & บัญชี
              </div>
              {results.passwords.map((pw) => (
                <div
                  key={pw.id}
                  className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('passwords');
                      handleClose();
                    }}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    <Key size={15} weight="bold" className="text-[var(--text-secondary)] shrink-0" />
                    <div className="truncate">
                      <div className="text-sm font-medium truncate">{pw.title}</div>
                      <div className="text-xs text-[var(--text-secondary)] truncate font-mono-num">
                        {pw.username}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void copyToClipboard(pw.password, `รหัสผ่าน ${pw.title}`, true);
                      handleClose();
                    }}
                    className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Copy size={13} weight="bold" />
                    คัดลอกรหัส
                  </button>
                </div>
              ))}
            </div>
          )}

          {results.cards.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                บัตรเครดิต & เดบิต
              </div>
              {results.cards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    onNavigate('cards');
                    handleClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)] text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreditCard
                      size={15}
                      weight="bold"
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="truncate">
                      <div className="text-sm font-medium truncate">
                        {card.name} •{card.last4}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">
                        {card.linkedServices.length > 0
                          ? `ผูกกับ: ${card.linkedServices.map((s) => s.name).join(', ')}`
                          : card.bankName}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono-num text-[var(--text-secondary)] shrink-0">
                    {card.cardType === 'credit' ? 'Credit' : 'Debit'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.subscriptions.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                วันครบกำหนด & บิลประจำ
              </div>
              {results.subscriptions.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    onNavigate('subscriptions');
                    handleClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)] text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CalendarCheck
                      size={15}
                      weight="bold"
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="truncate">
                      <div className="text-sm font-medium truncate">{sub.name}</div>
                      <div className="text-xs text-[var(--text-muted)] font-mono-num">
                        ครบกำหนด {formatThaiDate(sub.nextDueDate)}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono-num font-semibold shrink-0">
                    {formatCurrency(sub.amount)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.bookmarks.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                บุ๊กมาร์กลิงก์
              </div>
              {results.bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('library');
                      handleClose();
                    }}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    <BookmarkSimple
                      size={15}
                      weight="bold"
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="truncate">
                      <div className="text-sm font-medium truncate">{bm.title}</div>
                      <div className="text-xs font-mono-num text-[var(--text-muted)] truncate">
                        {getDomainFromUrl(bm.url)}
                      </div>
                    </div>
                  </button>
                  <a
                    href={bm.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleClose}
                    className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1 shrink-0"
                  >
                    เปิดเว็บ
                    <ArrowSquareOut size={12} weight="bold" />
                  </a>
                </div>
              ))}
            </div>
          )}

          {results.documents.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                ไฟล์เอกสารสำคัญ
              </div>
              {results.documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    onNavigate('library');
                    handleClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)] text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText
                      size={15}
                      weight="bold"
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <span className="text-sm font-medium truncate">{doc.title}</span>
                  </div>
                  <span className="text-xs font-mono-num text-[var(--text-muted)] shrink-0">
                    {doc.fileName || 'เอกสาร'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.notes.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                บันทึกด่วน & เลขบัญชี
              </div>
              {results.notes.map((nt) => (
                <div
                  key={nt.id}
                  className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('library');
                      handleClose();
                    }}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    <NoteBlank
                      size={15}
                      weight="bold"
                      className="text-[var(--text-secondary)] shrink-0"
                    />
                    <div className="truncate">
                      <div className="text-sm font-medium truncate">{nt.title}</div>
                      {nt.quickCopyValue && !nt.isSensitive && (
                        <div className="text-xs text-[var(--text-secondary)] font-mono-num truncate">
                          {nt.quickCopyValue}
                        </div>
                      )}
                    </div>
                  </button>
                  {nt.quickCopyValue && (
                    <button
                      type="button"
                      onClick={() => {
                        void copyToClipboard(nt.quickCopyValue!, nt.title, nt.isSensitive);
                        handleClose();
                      }}
                      className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Copy size={13} weight="bold" />
                      คัดลอกค่า
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {results.assets.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                รายการทรัพย์สิน
              </div>
              {results.assets.map((as) => (
                <button
                  key={as.id}
                  type="button"
                  onClick={() => {
                    onNavigate('assets');
                    handleClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)] text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Bank size={15} weight="bold" className="text-[var(--text-secondary)] shrink-0" />
                    <span className="text-sm font-medium truncate">{as.name}</span>
                  </div>
                  <span className="text-xs font-mono-num font-medium text-[var(--text-primary)] shrink-0">
                    {formatCurrency(as.currentValue)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.transactions.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                รายรับ-รายจ่าย
              </div>
              {results.transactions.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => {
                    onNavigate('ledger');
                    handleClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[var(--bg-hover)] text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Receipt size={15} weight="bold" className="text-[var(--text-secondary)] shrink-0" />
                    <span className="text-sm truncate">{tx.title}</span>
                  </div>
                  <span
                    className={`text-xs font-mono-num font-medium shrink-0 ${
                      tx.type === 'income'
                        ? 'text-[var(--pastel-sage-text)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
          <span>ค้นหาข้อมูลทุกหมวดหมู่ใน KURA</span>
          <span className="hidden sm:inline-flex items-center gap-1">
            กด <kbd className="kura-kbd">ESC</kbd> เพื่อปิด
            <ArrowRight size={11} />
          </span>
        </div>
      </div>
    </div>
  );
};

import {
  ArrowsLeftRight,
  CalendarCheck,
  CheckSquare,
  Copy,
  CreditCard,
  Eye,
  EyeSlash,
  PencilSimple,
  Plus,
  Square,
  Trash,
  X,
} from '@phosphor-icons/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../components/data-display/DataTable';
import { FieldError } from '../components/ui/FieldError';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/SearchInput';
import { ViewModeToggle } from '../components/ui/ViewModeToggle';
import { useVault } from '../context/VaultContext';
import {
  BILLING_CYCLE_META,
  CARD_NETWORK_META,
  CARD_TYPE_META,
  formatCardNumberDisplay,
  formatCurrency,
  getCurrentYearMonth,
} from '../lib/format';
import { useHotkeyN } from '../lib/useHotkeyN';
import { useVaultSearch } from '../lib/useVaultSearch';
import { cardFormSchema, type FieldErrors, validateWithSchema } from '../schemas';
import type { CardItem, CardNetwork, CardType, ViewMode } from '../types/vault';

interface CardsViewProps {
  autoOpenNew?: boolean;
  onConsumedAutoOpen?: () => void;
}

export const CardsView: React.FC<CardsViewProps> = ({
  autoOpenNew,
  onConsumedAutoOpen,
}) => {
  const {
    data,
    saveCard,
    deleteCard,
    addLinkedServiceToCard,
    removeLinkedServiceFromCard,
    toggleCardServiceMigrated,
    migrateCardServices,
    copyToClipboard,
  } = useVault();

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CardType>('all');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [serviceDrafts, setServiceDrafts] = useState<Record<string, string>>({});
  const [checklistModeIds, setChecklistModeIds] = useState<Record<string, boolean>>({});
  const [formErrors, setFormErrors] = useState<FieldErrors>({});

  // Add / Edit Card Modal
  const [modalOpen, setModalOpen] = useState<boolean>(() => Boolean(autoOpenNew));
  const [editingCard, setEditingCard] = useState<CardItem | null>(null);
  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [cardType, setCardType] = useState<CardType>('credit');
  const [network, setNetwork] = useState<CardNetwork>('visa');
  const [cardNumber, setCardNumber] = useState('');
  const [last4, setLast4] = useState('');
  const [holderName, setHolderName] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('');
  const [expiryYear, setExpiryYear] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [statementDay, setStatementDay] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);

  // Migrate services modal
  const [migratingCard, setMigratingCard] = useState<CardItem | null>(null);
  const [targetCardId, setTargetCardId] = useState('');

  useEffect(() => {
    if (autoOpenNew) onConsumedAutoOpen?.();
  }, [autoOpenNew, onConsumedAutoOpen]);

  const openCreateModal = useCallback(() => {
    setEditingCard(null);
    setName('');
    setBankName('');
    setCardType('credit');
    setNetwork('visa');
    setCardNumber('');
    setLast4('');
    setHolderName('');
    setExpiryMonth('');
    setExpiryYear('');
    setCreditLimit('');
    setStatementDay('');
    setDueDay('');
    setNotes('');
    setActive(true);
    setFormErrors({});
    setModalOpen(true);
  }, []);

  useHotkeyN(!modalOpen && !migratingCard, openCreateModal);

  const openEditModal = (card: CardItem) => {
    setEditingCard(card);
    setName(card.name);
    setBankName(card.bankName);
    setCardType(card.cardType);
    setNetwork(card.network);
    setCardNumber(card.cardNumber || '');
    setLast4(card.last4);
    setHolderName(card.holderName || '');
    setExpiryMonth(card.expiryMonth || '');
    setExpiryYear(card.expiryYear || '');
    setCreditLimit(card.creditLimit ? String(card.creditLimit) : '');
    setStatementDay(card.statementDay ? String(card.statementDay) : '');
    setDueDay(card.dueDay ? String(card.dueDay) : '');
    setNotes(card.notes || '');
    setActive(card.active);
    setFormErrors({});
    setModalOpen(true);
  };

  const handleCardNumberChange = (val: string) => {
    setCardNumber(val);
    const digits = val.replace(/\D/g, '');
    if (digits.length >= 4) {
      setLast4(digits.slice(-4));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDigits = cardNumber.replace(/\D/g, '');
    const resolvedLast4 = (last4.replace(/\D/g, '') || cleanDigits.slice(-4)).slice(-4);

    const parsedLimit =
      cardType === 'credit' && creditLimit.trim() !== '' ? Number(creditLimit) : undefined;
    const parsedStatement =
      statementDay.trim() !== '' ? Number(statementDay) : undefined;
    const parsedDue = dueDay.trim() !== '' ? Number(dueDay) : undefined;

    const validation = validateWithSchema(cardFormSchema, {
      name,
      bankName,
      cardType,
      network,
      cardNumber: cleanDigits || undefined,
      last4: resolvedLast4,
      holderName: holderName || undefined,
      expiryMonth: expiryMonth.trim() || undefined,
      expiryYear: expiryYear.trim() || undefined,
      creditLimit: parsedLimit,
      statementDay: parsedStatement,
      dueDay: parsedDue,
      notes: notes || undefined,
      active,
    });

    if (!validation.ok) {
      setFormErrors(validation.fieldErrors);
      return;
    }

    setFormErrors({});
    saveCard({
      id: editingCard?.id,
      ...validation.data,
      cardNumber: cleanDigits.length >= 12 ? cleanDigits : undefined,
      linkedServices: editingCard ? editingCard.linkedServices : [],
      pinned: editingCard?.pinned,
    });
    setModalOpen(false);
  };

  const { items: searchedCards, isLoading: isSearchLoading } = useVaultSearch<CardItem>({
    scope: 'cards',
    query: search,
    category: typeFilter,
    debounceMs: 300,
  });

  const currentYm = getCurrentYearMonth();

  // Compute current month spending per card from Ledger transactions
  const monthlySpendByCard = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of data.transactions) {
      if (tx.type === 'expense' && tx.cardId && tx.date.startsWith(currentYm)) {
        map.set(tx.cardId, (map.get(tx.cardId) || 0) + tx.amount);
      }
    }
    return map;
  }, [data.transactions, currentYm]);

  // Group linked subscriptions by cardId
  const linkedSubsByCard = useMemo(() => {
    const map = new Map<string, typeof data.subscriptions>();
    for (const sub of data.subscriptions) {
      if (sub.active && sub.cardId) {
        const list = map.get(sub.cardId) || [];
        list.push(sub);
        map.set(sub.cardId, list);
      }
    }
    return map;
  }, [data.subscriptions]);

  const summary = useMemo(() => {
    let totalCreditLimit = 0;
    let totalCreditSpent = 0;
    let totalDebitSpent = 0;
    for (const card of data.cards) {
      if (!card.active) continue;
      const spent = monthlySpendByCard.get(card.id) || 0;
      if (card.cardType === 'credit') {
        totalCreditLimit += card.creditLimit || 0;
        totalCreditSpent += spent;
      } else {
        totalDebitSpent += spent;
      }
    }
    return {
      totalCards: data.cards.length,
      totalCreditLimit,
      totalCreditSpent,
      totalRemainingCredit: Math.max(0, totalCreditLimit - totalCreditSpent),
      totalMonthlyCardSpend: totalCreditSpent + totalDebitSpent,
    };
  }, [data.cards, monthlySpendByCard]);

  return (
    <div className="space-y-5 animate-kura-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
            Cards & Linked Services
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">บัตรเครดิต & บัตรเดบิต</h1>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button
            type="button"
            onClick={openCreateModal}
            className="kura-btn-primary px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            เพิ่มบัตรใหม่
            <kbd className="hidden lg:inline-block ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono-num">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">ยอดใช้ผ่านบัตรเดือนนี้</div>
          <div className="mt-1 text-2xl font-semibold font-mono-num">
            {formatCurrency(summary.totalMonthlyCardSpend)}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            คำนวณอัตโนมัติจากหน้ารายรับ-รายจ่าย
          </p>
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">วงเงินบัตรเครดิตคงเหลือรวม</div>
          <div className="mt-1 text-2xl font-semibold font-mono-num text-[var(--pastel-sage-text)]">
            {formatCurrency(summary.totalRemainingCredit)}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] font-mono-num">
            จากวงเงินรวม {formatCurrency(summary.totalCreditLimit)}
          </p>
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">บัตรที่จัดเก็บทั้งหมด</div>
          <div className="mt-1 text-2xl font-semibold font-mono-num">
            {summary.totalCards} ใบ
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            ไม่เก็บ CVV / รหัสหลังบัตรเพื่อความปลอดภัย
          </p>
        </div>
      </div>

      {/* Search + Type Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: `ทั้งหมด (${data.cards.length})` },
              {
                id: 'credit',
                label: `บัตรเครดิต (${data.cards.filter((c) => c.cardType === 'credit').length})`,
              },
              {
                id: 'debit',
                label: `บัตรเดบิต (${data.cards.filter((c) => c.cardType === 'debit').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                typeFilter === tab.id
                  ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <SearchInput
          value={search}
          onChange={setSearch}
          isLoading={isSearchLoading}
          placeholder="ค้นหาชื่อบัตร, 4 ตัวท้าย, หรือแอปที่ผูกไว้..."
          className="sm:w-72"
        />
      </div>

      {/* Cards Grid */}
      {searchedCards.length === 0 ? (
        <div className="kura-card p-10 text-center space-y-3">
          <CreditCard size={28} className="mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-medium">ยังไม่มีข้อมูลบัตรในคลัง</div>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            บันทึกเลขบัตรเครดิต/เดบิต (หรือแค่ 4 ตัวท้าย) เพื่อดูว่าผูกกับแอปไหนไว้บ้าง และติดตามวงเงินคงเหลือในหน้ารายรับ-รายจ่าย
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          {viewMode === 'table' && (
            <DataTable
              headers={[
                { label: 'ชื่อบัตร & ธนาคาร' },
                { label: 'เลขบัตร / หมดอายุ' },
                { label: 'แอป & บิลที่ผูกไว้' },
                { label: 'ใช้เดือนนี้', align: 'right' },
                { label: 'วงเงินคงเหลือ', align: 'right' },
                { label: 'จัดการ', align: 'right' },
              ]}
            >
              {searchedCards.map((card) => {
                const typeMeta = CARD_TYPE_META[card.cardType];
                const spent = monthlySpendByCard.get(card.id) || 0;
                const limit = card.creditLimit || 0;
                const remaining = limit > 0 ? Math.max(0, limit - spent) : null;
                const linkedSubs = linkedSubsByCard.get(card.id) || [];
                const totalLinked = linkedSubs.length + card.linkedServices.length;

                return (
                  <tr
                    key={card.id}
                    className="hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-[var(--text-primary)]">{card.name}</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className={`kura-badge kura-badge-${typeMeta.badgeTone}`}>
                          {typeMeta.shortLabel}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">{card.bankName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono-num text-xs">
                      <div className="font-medium">•••• {card.last4}</div>
                      <div className="text-[var(--text-muted)]">
                        {card.expiryMonth && card.expiryYear
                          ? `EXP ${card.expiryMonth}/${card.expiryYear}`
                          : CARD_NETWORK_META[card.network].label}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-[var(--text-secondary)]">
                      {totalLinked > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {linkedSubs.slice(0, 2).map((s) => (
                            <span key={s.id} className="kura-badge kura-badge-info">
                              {s.name}
                            </span>
                          ))}
                          {card.linkedServices.slice(0, 3).map((s) => (
                            <span key={s.id} className="kura-badge kura-badge-neutral">
                              {s.name}
                            </span>
                          ))}
                          {totalLinked > 5 && (
                            <span className="text-[11px] text-[var(--text-muted)]">
                              +{totalLinked - 5}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">ยังไม่ผูกบริการ</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold whitespace-nowrap">
                      {formatCurrency(spent)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs whitespace-nowrap">
                      {remaining !== null ? (
                        <span className="font-semibold text-[var(--pastel-sage-text)]">
                          {formatCurrency(remaining)}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {card.cardNumber && (
                          <button
                            type="button"
                            onClick={() =>
                              void copyToClipboard(card.cardNumber!, `เลขบัตร ${card.name}`, true)
                            }
                            className="kura-btn-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1"
                          >
                            <Copy size={12} weight="bold" />
                            คัดลอก
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(card)}
                          className="kura-btn-ghost p-1.5"
                        >
                          <PencilSimple size={14} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCard(card.id)}
                          className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                        >
                          <Trash size={14} weight="bold" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          )}

          {/* Grid View (Default on Cards + Mobile fallback) */}
          <div
            className={`${
              viewMode === 'table' ? 'grid md:hidden' : 'grid'
            } grid-cols-1 lg:grid-cols-2 gap-4`}
          >
          {searchedCards.map((card) => {
            const typeMeta = CARD_TYPE_META[card.cardType];
            const spent = monthlySpendByCard.get(card.id) || 0;
            const limit = card.creditLimit || 0;
            const remaining = limit > 0 ? Math.max(0, limit - spent) : 0;
            const usedPct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
            const linkedSubs = linkedSubsByCard.get(card.id) || [];
            const isRevealed = Boolean(revealedIds[card.id]);
            const isChecklistMode = Boolean(checklistModeIds[card.id]);
            const draftService = serviceDrafts[card.id] || '';
            const otherCards = data.cards.filter((c) => c.id !== card.id && c.active);

            return (
              <article
                key={card.id}
                className="kura-card p-5 flex flex-col justify-between gap-4"
              >
                {/* Card Top Section */}
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-semibold tracking-tight">{card.name}</h2>
                        <span className={`kura-badge kura-badge-${typeMeta.badgeTone}`}>
                          {typeMeta.label}
                        </span>
                        <span className="kura-badge kura-badge-neutral">
                          {CARD_NETWORK_META[card.network].label}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">{card.bankName}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(card)}
                        aria-label={`แก้ไข ${card.name}`}
                        className="kura-btn-ghost p-1.5"
                      >
                        <PencilSimple size={15} weight="bold" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCard(card.id)}
                        aria-label={`ลบ ${card.name}`}
                        className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                      >
                        <Trash size={15} weight="bold" />
                      </button>
                    </div>
                  </div>

                  {/* Masked Card Number Box */}
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono-num text-sm sm:text-base font-semibold tracking-wider select-all">
                        {formatCardNumberDisplay(card.cardNumber, card.last4, isRevealed)}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-muted)] font-mono-num">
                        {card.expiryMonth && card.expiryYear && (
                          <span>
                            EXP {card.expiryMonth}/{card.expiryYear}
                          </span>
                        )}
                        {card.statementDay && <span>สรุปยอดวันที่ {card.statementDay}</span>}
                        {card.dueDay && <span>ครบกำหนดวันที่ {card.dueDay}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {card.cardNumber && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                            }
                            aria-label="แสดงหรือซ่อนเลขหน้าบัตร"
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
                              void copyToClipboard(card.cardNumber!, `เลขบัตร ${card.name}`, true)
                            }
                            className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                          >
                            <Copy size={12} weight="bold" />
                            คัดลอก
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Credit Limit / Monthly Usage Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">
                        {card.cardType === 'credit'
                          ? `ใช้ไปเดือนนี้ ${formatCurrency(spent)}`
                          : `ยอดตัดบัตรเดือนนี้ ${formatCurrency(spent)}`}
                      </span>
                      {card.cardType === 'credit' && limit > 0 && (
                        <span className="font-mono-num font-semibold text-[var(--pastel-sage-text)]">
                          วงเงินคงเหลือ {formatCurrency(remaining)}
                        </span>
                      )}
                    </div>

                    {card.cardType === 'credit' && limit > 0 && (
                      <div className="h-2 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${usedPct}%`,
                            backgroundColor:
                              usedPct >= 85
                                ? 'var(--bar-rose)'
                                : usedPct >= 60
                                ? 'var(--bar-ochre)'
                                : 'var(--bar-slate)',
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Linked Subscriptions & Apps */}
                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        แอปและบริการที่ผูกไว้ ({linkedSubs.length + card.linkedServices.length})
                      </span>
                      <div className="flex items-center gap-2">
                        {card.linkedServices.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setChecklistModeIds((prev) => ({
                                ...prev,
                                [card.id]: !prev[card.id],
                              }))
                            }
                            className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2"
                          >
                            {isChecklistMode ? 'ปิดเช็คลิสต์' : 'เช็คลิสต์เปลี่ยนบัตร'}
                          </button>
                        )}
                        {otherCards.length > 0 &&
                          linkedSubs.length + card.linkedServices.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setMigratingCard(card);
                                setTargetCardId(otherCards[0].id);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--pastel-slate-text)] hover:underline"
                            >
                              <ArrowsLeftRight size={12} weight="bold" />
                              ย้ายไปบัตรอื่น
                            </button>
                          )}
                      </div>
                    </div>

                    {/* Auto-linked Subscriptions */}
                    {linkedSubs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {linkedSubs.map((sub) => (
                          <span
                            key={sub.id}
                            className="kura-badge kura-badge-info"
                            title={`บิลประจำ ${formatCurrency(sub.amount)} ${BILLING_CYCLE_META[sub.billingCycle].shortLabel}`}
                          >
                            <CalendarCheck size={11} weight="bold" />
                            {sub.name} · {formatCurrency(sub.amount)}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Manual Linked Apps */}
                    {card.linkedServices.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {card.linkedServices.map((svc) => (
                          <span
                            key={svc.id}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs border transition-colors ${
                              svc.migrated
                                ? 'border-[var(--border-hairline)] bg-[var(--pastel-sage-bg)] text-[var(--pastel-sage-text)] line-through opacity-80'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                            }`}
                          >
                            {isChecklistMode && (
                              <button
                                type="button"
                                onClick={() => toggleCardServiceMigrated(card.id, svc.id)}
                                aria-label={`เช็กย้าย ${svc.name}`}
                              >
                                {svc.migrated ? (
                                  <CheckSquare size={14} weight="fill" />
                                ) : (
                                  <Square size={14} weight="bold" />
                                )}
                              </button>
                            )}
                            <span>{svc.name}</span>
                            <button
                              type="button"
                              onClick={() => removeLinkedServiceFromCard(card.id, svc.id)}
                              aria-label={`นำ ${svc.name} ออก`}
                              className="text-[var(--text-muted)] hover:text-[var(--pastel-rose-text)]"
                            >
                              <X size={11} weight="bold" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Quick Inline Add Service */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draftService.trim()) return;
                        addLinkedServiceToCard(card.id, draftService);
                        setServiceDrafts((prev) => ({ ...prev, [card.id]: '' }));
                      }}
                      className="flex items-center gap-1.5 pt-1"
                    >
                      <input
                        type="text"
                        value={draftService}
                        onChange={(e) =>
                          setServiceDrafts((prev) => ({ ...prev, [card.id]: e.target.value }))
                        }
                        placeholder="+ เพิ่มแอปที่ผูกบัตรนี้ เช่น Grab, Shopee, Apple Pay..."
                        className="kura-input text-xs py-1.5"
                      />
                      <button
                        type="submit"
                        disabled={!draftService.trim()}
                        className="kura-btn-secondary px-3 py-1.5 text-xs shrink-0 disabled:opacity-40"
                      >
                        เพิ่ม
                      </button>
                    </form>
                  </div>
                </div>

                {card.notes && (
                  <p className="text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-hairline)]">
                    {card.notes}
                  </p>
                )}
              </article>
            );
          })}
          </div>
        </>
      )}

      {/* Add / Edit Card Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCard ? 'แก้ไขข้อมูลบัตร' : 'เพิ่มบัตรเครดิต / บัตรเดบิต'}
        subtitle="ไม่ต้องกรอก CVV หรือรหัสหลังบัตร เพื่อความปลอดภัยสูงสุด"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ชื่อบัตร *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น KTC Visa Signature, KBank Debit"
                className={`kura-input ${formErrors.name ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.name} />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ธนาคาร / ผู้ออกบัตร *
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="เช่น กสิกรไทย, กรุงไทย (KTC), SCB"
                className={`kura-input ${formErrors.bankName ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.bankName} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ประเภทบัตร
              </label>
              <select
                value={cardType}
                onChange={(e) => setCardType(e.target.value as CardType)}
                className="kura-input"
              >
                <option value="credit">บัตรเครดิต (Credit)</option>
                <option value="debit">บัตรเดบิต (Debit)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                เครือข่ายบัตร
              </label>
              <select
                value={network}
                onChange={(e) => setNetwork(e.target.value as CardNetwork)}
                className="kura-input"
              >
                {(Object.keys(CARD_NETWORK_META) as CardNetwork[]).map((net) => (
                  <option key={net} value={net}>
                    {CARD_NETWORK_META[net].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                เลขหน้าบัตร 16 หลัก (ไม่บังคับ — เว้นว่างใส่แค่ 4 ตัวท้ายได้)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cardNumber}
                onChange={(e) => handleCardNumberChange(e.target.value)}
                placeholder="4512 0000 0000 8842"
                className={`kura-input font-mono-num ${formErrors.cardNumber ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.cardNumber} />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                เลขท้าย 4 ตัว *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="8842"
                className={`kura-input font-mono-num ${formErrors.last4 ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.last4} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                เดือนหมดอายุ
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={expiryMonth}
                onChange={(e) => setExpiryMonth(e.target.value.replace(/\D/g, '').slice(0, 2))}
                placeholder="MM"
                className={`kura-input font-mono-num ${formErrors.expiryMonth ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.expiryMonth} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ปีหมดอายุ (ค.ศ.)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={expiryYear}
                onChange={(e) => setExpiryYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="28"
                className={`kura-input font-mono-num ${formErrors.expiryYear ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.expiryYear} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                วันสรุปยอด
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                value={statementDay}
                onChange={(e) => setStatementDay(e.target.value)}
                placeholder="18"
                className={`kura-input font-mono-num ${formErrors.statementDay ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.statementDay} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                วันครบชำระ
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={31}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                placeholder="5"
                className={`kura-input font-mono-num ${formErrors.dueDay ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.dueDay} />
            </div>
          </div>

          {cardType === 'credit' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                วงเงินบัตรเครดิต (บาท — ใช้คำนวณวงเงินคงเหลือในหน้ารายรับ-จ่าย)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                placeholder="เช่น 100000"
                className={`kura-input font-mono-num ${formErrors.creditLimit ? '!border-[var(--pastel-rose-text)]' : ''}`}
              />
              <FieldError message={formErrors.creditLimit} />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              ชื่อบนบัตร / หมายเหตุ
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="เช่น สิทธิประโยชน์สะสมแต้ม, บัตรสำรอง..."
              className="kura-input"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              {editingCard ? 'บันทึกการแก้ไข' : 'บันทึกบัตร'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Migrate Services to Replacement Card Modal */}
      <Modal
        open={Boolean(migratingCard)}
        onClose={() => setMigratingCard(null)}
        title="ย้ายแอปและบิลประจำไปบัตรใบใหม่"
        subtitle={
          migratingCard
            ? `ย้ายจาก ${migratingCard.name} •${migratingCard.last4}`
            : undefined
        }
        maxWidthClass="sm:max-w-md"
      >
        {migratingCard && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              ระบบจะย้ายรายการบิลประจำ (Subscriptions) และคัดลอกรายชื่อแอปที่ผูกไว้ทั้งหมดไปยังบัตรใบใหม่ พร้อมทำเครื่องหมายว่าย้ายแล้วบนบัตรใบเดิม
            </p>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                เลือกบัตรปลายทาง
              </label>
              <select
                value={targetCardId}
                onChange={(e) => setTargetCardId(e.target.value)}
                className="kura-input"
              >
                {data.cards
                  .filter((c) => c.id !== migratingCard.id && c.active)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} •{c.last4} ({CARD_TYPE_META[c.cardType].shortLabel})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setMigratingCard(null)}
                className="kura-btn-secondary px-4 py-2 text-xs"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  migrateCardServices(migratingCard.id, targetCardId);
                  setMigratingCard(null);
                }}
                className="kura-btn-primary px-4 py-2 text-xs"
              >
                ยืนยันย้ายบริการทั้งหมด
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

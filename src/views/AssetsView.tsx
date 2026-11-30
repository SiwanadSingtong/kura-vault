import {
  Bank,
  Copy,
  FileText,
  PencilSimple,
  Plus,
  PushPin,
  Trash,
  TrendDown,
  TrendUp,
} from '@phosphor-icons/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { ViewModeToggle } from '../components/ui/ViewModeToggle';
import { useVault } from '../context/VaultContext';
import { ASSET_CATEGORY_META, formatCurrency, formatThaiDate } from '../lib/format';
import { useHotkeyN } from '../lib/useHotkeyN';
import { assetFormSchema, validateWithSchema } from '../schemas';
import type { AssetCategory, AssetItem, ViewMode } from '../types/vault';

interface AssetsViewProps {
  autoOpenNew?: boolean;
  onConsumedAutoOpen?: () => void;
}

export const AssetsView: React.FC<AssetsViewProps> = ({
  autoOpenNew,
  onConsumedAutoOpen,
}) => {
  const { data, saveAsset, deleteAsset, togglePinAsset, copyToClipboard, showToast } = useVault();
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [filterCat, setFilterCat] = useState<AssetCategory | 'all'>('all');

  // Form Modal State
  const [modalOpen, setModalOpen] = useState<boolean>(() => Boolean(autoOpenNew));
  const [editingItem, setEditingItem] = useState<AssetItem | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('cash');
  const [currentValue, setCurrentValue] = useState('');
  const [costBasis, setCostBasis] = useState('');
  const [institutionOrLocation, setInstitutionOrLocation] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [notes, setNotes] = useState('');
  const [pinned, setPinned] = useState(false);

  const openCreateModal = useCallback(() => {
    setEditingItem(null);
    setName('');
    setCategory('cash');
    setCurrentValue('');
    setCostBasis('');
    setInstitutionOrLocation('');
    setIdentifier('');
    setNotes('');
    setPinned(false);
    setModalOpen(true);
  }, []);

  useHotkeyN(!modalOpen, openCreateModal);

  useEffect(() => {
    if (autoOpenNew) {
      onConsumedAutoOpen?.();
    }
  }, [autoOpenNew, onConsumedAutoOpen]);

  const openEditModal = (item: AssetItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setCurrentValue(String(item.currentValue));
    setCostBasis(item.costBasis !== undefined ? String(item.costBasis) : '');
    setInstitutionOrLocation(item.institutionOrLocation || '');
    setIdentifier(item.identifier || '');
    setNotes(item.notes || '');
    setPinned(Boolean(item.pinned));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWithSchema(assetFormSchema, {
      name,
      category,
      currentValue: currentValue.trim() === '' ? Number.NaN : Number(currentValue),
      costBasis: costBasis.trim() !== '' ? Number(costBasis) : undefined,
      institutionOrLocation: institutionOrLocation || undefined,
      identifier: identifier || undefined,
      notes: notes || undefined,
      pinned,
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }

    saveAsset({
      id: editingItem?.id,
      ...validation.data,
    });
    setModalOpen(false);
  };

  const linkedDocCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of data.documents) {
      if (d.linkedAssetId) {
        map.set(d.linkedAssetId, (map.get(d.linkedAssetId) || 0) + 1);
      }
    }
    return map;
  }, [data.documents]);

  const summary = useMemo(() => {
    let grossAssets = 0;
    let liabilities = 0;
    let totalCostBasis = 0;
    let comparableCurrent = 0;
    const byCategory: Record<AssetCategory, number> = {
      cash: 0,
      investment: 0,
      property: 0,
      valuables: 0,
      liability: 0,
    };

    for (const item of data.assets) {
      byCategory[item.category] += item.currentValue;
      if (item.category === 'liability') {
        liabilities += item.currentValue;
      } else {
        grossAssets += item.currentValue;
        if (typeof item.costBasis === 'number' && item.costBasis > 0) {
          totalCostBasis += item.costBasis;
          comparableCurrent += item.currentValue;
        }
      }
    }

    const totalGain = comparableCurrent - totalCostBasis;
    const gainPct = totalCostBasis > 0 ? (totalGain / totalCostBasis) * 100 : 0;

    return {
      grossAssets,
      liabilities,
      netWorth: grossAssets - liabilities,
      totalGain,
      gainPct,
      hasGainComparison: totalCostBasis > 0,
      byCategory,
    };
  }, [data.assets]);

  const filteredAssets = useMemo(() => {
    return [...data.assets]
      .sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) {
          return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        }
        return b.currentValue - a.currentValue;
      })
      .filter((item) => (filterCat === 'all' ? true : item.category === filterCat));
  }, [data.assets, filterCat]);

  const positiveCategories: AssetCategory[] = ['cash', 'investment', 'property', 'valuables'];

  return (
    <div className="space-y-5 animate-kura-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
            Net Worth & Inventory
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">รายการทรัพย์สิน & หนี้สิน</h1>
        </div>
        <div className="flex items-center gap-2">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button
            type="button"
            onClick={openCreateModal}
            className="kura-btn-primary px-4 py-2 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            เพิ่มรายการทรัพย์สิน
            <kbd className="hidden lg:inline-block ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono-num">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">มูลค่าสุทธิ (Net Worth)</div>
          <div className="mt-1 text-2xl font-semibold font-mono-num tracking-tight">
            {formatCurrency(summary.netWorth)}
          </div>
          {summary.hasGainComparison && (
            <div className="mt-2">
              <span
                className={`kura-badge ${
                  summary.totalGain >= 0 ? 'kura-badge-positive' : 'kura-badge-danger'
                }`}
              >
                {summary.totalGain >= 0 ? (
                  <TrendUp size={12} weight="bold" />
                ) : (
                  <TrendDown size={12} weight="bold" />
                )}
                {formatCurrency(summary.totalGain, true)} ({summary.gainPct >= 0 ? '+' : ''}
                {summary.gainPct.toFixed(1)}%)
              </span>
            </div>
          )}
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">ทรัพย์สินรวมทั้งหมด</div>
          <div className="mt-1 text-2xl font-semibold font-mono-num tracking-tight text-[var(--pastel-sage-text)]">
            {formatCurrency(summary.grossAssets)}
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            รวมเงินสด พอร์ตลงทุน อสังหาฯ และของมีค่า
          </p>
        </div>

        <div className="kura-card p-4 sm:p-5">
          <div className="text-xs text-[var(--text-secondary)]">หนี้สิน / ยอดผ่อนคงค้าง</div>
          <div className="mt-1 text-2xl font-semibold font-mono-num tracking-tight text-[var(--pastel-rose-text)]">
            {summary.liabilities > 0 ? `-${formatCurrency(summary.liabilities)}` : '฿0'}
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            หักออกจากทรัพย์สินรวมเพื่อคำนวณ Net Worth
          </p>
        </div>
      </div>

      {/* Allocation Bar */}
      {summary.grossAssets > 0 && (
        <div className="kura-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">สัดส่วนการกระจายทรัพย์สิน</span>
            <span className="font-mono-num text-[var(--text-muted)]">100%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[var(--bg-hover)] overflow-hidden flex gap-0.5">
            {positiveCategories.map((cat) => {
              const val = summary.byCategory[cat];
              if (val <= 0) return null;
              const pct = (val / summary.grossAssets) * 100;
              return (
                <div
                  key={cat}
                  style={{
                    width: `${Math.max(pct, 2)}%`,
                    backgroundColor: ASSET_CATEGORY_META[cat].barColor,
                  }}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
            {positiveCategories.map((cat) => {
              const val = summary.byCategory[cat];
              if (val <= 0) return null;
              const pct = ((val / summary.grossAssets) * 100).toFixed(1);
              return (
                <div key={cat} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ASSET_CATEGORY_META[cat].barColor }}
                  />
                  <span className="text-[var(--text-secondary)]">
                    {ASSET_CATEGORY_META[cat].shortLabel}
                  </span>
                  <span className="font-mono-num font-medium">{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterCat('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 border transition-colors ${
            filterCat === 'all'
              ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
          }`}
        >
          ทั้งหมด ({data.assets.length})
        </button>
        {(Object.keys(ASSET_CATEGORY_META) as AssetCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium shrink-0 border transition-colors ${
              filterCat === cat
                ? 'bg-[var(--text-primary)] text-[var(--text-inverse)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
            }`}
          >
            {ASSET_CATEGORY_META[cat].shortLabel}
          </button>
        ))}
      </div>

      {/* Asset Items */}
      {filteredAssets.length === 0 ? (
        <div className="kura-card p-10 text-center space-y-3">
          <Bank size={28} className="mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-medium">ยังไม่มีรายการในหมวดนี้</div>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            บันทึกบัญชีเงินฝาก หุ้น กองทุน ทองคำ อุปกรณ์ทำงาน หรือรายการผ่อนชำระเพื่อติดตามทรัพย์สินทั้งหมดในที่เดียว
          </p>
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
                      <th className="py-2.5 px-4 font-semibold">รายการทรัพย์สิน</th>
                      <th className="py-2.5 px-3 font-semibold">หมวดหมู่</th>
                      <th className="py-2.5 px-3 font-semibold">ธนาคาร / รหัสอ้างอิง</th>
                      <th className="py-2.5 px-3 font-semibold text-right">ต้นทุน</th>
                      <th className="py-2.5 px-3 font-semibold text-right">มูลค่าปัจจุบัน</th>
                      <th className="py-2.5 px-3 font-semibold text-right">ส่วนต่าง</th>
                      <th className="py-2.5 px-4 font-semibold text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                    {filteredAssets.map((item) => {
                      const meta = ASSET_CATEGORY_META[item.category];
                      const isLiability = item.category === 'liability';
                      const diff =
                        !isLiability && typeof item.costBasis === 'number' && item.costBasis > 0
                          ? item.currentValue - item.costBasis
                          : null;
                      const diffPct =
                        diff !== null && item.costBasis
                          ? ((diff / item.costBasis) * 100).toFixed(1)
                          : null;
                      const linkedDocs = linkedDocCountMap.get(item.id) || 0;

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-[var(--text-primary)]">
                              {item.name}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mt-0.5">
                              {item.notes && <span className="truncate max-w-xs">{item.notes}</span>}
                              {linkedDocs > 0 && (
                                <span className="inline-flex items-center gap-1 text-[var(--pastel-slate-text)]">
                                  <FileText size={12} weight="bold" />
                                  {linkedDocs} เอกสาร
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                              {meta.shortLabel}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs text-[var(--text-secondary)]">
                            <div>{item.institutionOrLocation || '—'}</div>
                            {item.identifier && (
                              <button
                                type="button"
                                onClick={() => void copyToClipboard(item.identifier!, item.name)}
                                className="mt-0.5 inline-flex items-center gap-1 font-mono-num text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                              >
                                {item.identifier}
                                <Copy size={11} weight="bold" />
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                            {item.costBasis ? formatCurrency(item.costBasis) : '—'}
                          </td>
                          <td
                            className={`py-3 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                              isLiability
                                ? 'text-[var(--pastel-rose-text)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {isLiability ? '-' : ''}
                            {formatCurrency(item.currentValue)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-xs whitespace-nowrap">
                            {diff !== null ? (
                              <span
                                className={
                                  diff >= 0
                                    ? 'text-[var(--pastel-sage-text)]'
                                    : 'text-[var(--pastel-rose-text)]'
                                }
                              >
                                {diff >= 0 ? '+' : ''}
                                {diffPct}%
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => togglePinAsset(item.id)}
                                className={`kura-btn-ghost p-1.5 ${
                                  item.pinned ? 'text-[var(--text-primary)]' : ''
                                }`}
                              >
                                <PushPin size={14} weight={item.pinned ? 'fill' : 'regular'} />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                aria-label={`แก้ไข ${item.name}`}
                                className="kura-btn-ghost p-1.5"
                              >
                                <PencilSimple size={14} weight="bold" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteAsset(item.id)}
                                aria-label={`ลบ ${item.name}`}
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

          {/* Grid / Mobile Cards */}
          <div className={`${viewMode === 'table' ? 'space-y-2.5 md:hidden' : 'space-y-2.5'}`}>
            {filteredAssets.map((item) => {
              const meta = ASSET_CATEGORY_META[item.category];
              const isLiability = item.category === 'liability';
              const diff =
                !isLiability && typeof item.costBasis === 'number' && item.costBasis > 0
                  ? item.currentValue - item.costBasis
                  : null;
              const diffPct =
                diff !== null && item.costBasis
                  ? ((diff / item.costBasis) * 100).toFixed(1)
                  : null;

              return (
                <article
                  key={item.id}
                  className="kura-card kura-card-interactive p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm sm:text-base font-semibold tracking-tight">
                        {item.name}
                      </h2>
                      <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                        {meta.shortLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                      {item.institutionOrLocation && <span>{item.institutionOrLocation}</span>}
                      {item.identifier && (
                        <button
                          type="button"
                          onClick={() => void copyToClipboard(item.identifier!, item.name)}
                          className="inline-flex items-center gap-1 font-mono-num text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <span>{item.identifier}</span>
                          <Copy size={12} weight="bold" />
                        </button>
                      )}
                      <span className="text-[var(--text-muted)]">
                        อัปเดต {formatThaiDate(item.updatedAt)}
                      </span>
                    </div>

                    {item.notes && <p className="text-xs text-[var(--text-muted)]">{item.notes}</p>}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-[var(--border-hairline)]">
                    <div className="sm:text-right">
                      <div
                        className={`text-base sm:text-lg font-semibold font-mono-num ${
                          isLiability
                            ? 'text-[var(--pastel-rose-text)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {isLiability ? '-' : ''}
                        {formatCurrency(item.currentValue)}
                      </div>
                      {diff !== null && (
                        <div
                          className={`text-xs font-mono-num ${
                            diff >= 0
                              ? 'text-[var(--pastel-sage-text)]'
                              : 'text-[var(--pastel-rose-text)]'
                          }`}
                        >
                          {formatCurrency(diff, true)} ({diff >= 0 ? '+' : ''}
                          {diffPct}%) จากทุน {formatCurrency(item.costBasis!)}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => togglePinAsset(item.id)}
                        className={`kura-btn-ghost p-1.5 ${
                          item.pinned ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <PushPin size={14} weight={item.pinned ? 'fill' : 'regular'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="kura-btn-ghost p-1.5"
                      >
                        <PencilSimple size={15} weight="bold" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAsset(item.id)}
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

      {/* Add / Edit Asset Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'อัปเดตรายการทรัพย์สิน' : 'เพิ่มรายการทรัพย์สิน / หนี้สิน'}
        subtitle="ติดตามมูลค่าปัจจุบัน ต้นทุน สถานที่เก็บ หรือเลขซีเรียลสำคัญ"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              ชื่อทรัพย์สิน / รายการ *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น เงินฝากออมทรัพย์, กองทุน S&P500, ทองคำแท่ง, MacBook Pro"
              className="kura-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ประเภท
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AssetCategory)}
                className="kura-input"
              >
                {(Object.keys(ASSET_CATEGORY_META) as AssetCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {ASSET_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                มูลค่าปัจจุบัน (บาท) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                required
                value={currentValue}
                onChange={(e) => setCurrentValue(e.target.value)}
                placeholder="0"
                className="kura-input font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {category !== 'liability' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  ราคาต้นทุนที่ซื้อ (บาท - ถ้ามี)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={costBasis}
                  onChange={(e) => setCostBasis(e.target.value)}
                  placeholder="ใช้คำนวณกำไร/ส่วนต่าง"
                  className="kura-input font-mono-num"
                />
              </div>
            )}

            <div className={category === 'liability' ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ธนาคาร / โบรกเกอร์ / สถานที่เก็บ
              </label>
              <input
                type="text"
                value={institutionOrLocation}
                onChange={(e) => setInstitutionOrLocation(e.target.value)}
                placeholder="เช่น กสิกรไทย, Dime!, ตู้เซฟห้องนอน"
                className="kura-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              เลขที่บัญชี / Serial Number / เลขกรมธรรม์ (ถ้ามี)
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="S/N หรือเลขที่อ้างอิง"
              className="kura-input font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              หมายเหตุ / วันหมดประกัน
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="รายละเอียดเพิ่มเติม..."
              className="kura-input"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              {editingItem ? 'บันทึกการอัปเดต' : 'เพิ่มทรัพย์สิน'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

import { ListBullets, SquaresFour } from '@phosphor-icons/react';
import React from 'react';
import type { ViewMode } from '../../types/vault';

interface ViewModeToggleProps {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
}

export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({ mode, onChange }) => {
  return (
    <div
      className="hidden md:inline-flex items-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5"
      role="group"
      aria-label="สลับมุมมองตารางหรือการ์ด"
    >
      <button
        type="button"
        onClick={() => onChange('table')}
        title="มุมมองตาราง"
        aria-pressed={mode === 'table'}
        className={`inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors ${
          mode === 'table'
            ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
        }`}
      >
        <ListBullets size={14} weight="bold" />
        ตาราง
      </button>
      <button
        type="button"
        onClick={() => onChange('grid')}
        title="มุมมองการ์ด"
        aria-pressed={mode === 'grid'}
        className={`inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors ${
          mode === 'grid'
            ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
        }`}
      >
        <SquaresFour size={14} weight="bold" />
        การ์ด
      </button>
    </div>
  );
};

import { CheckCircle } from '@phosphor-icons/react';
import React from 'react';
import { useVault } from '../../context/VaultContext';

export const Toast: React.FC = () => {
  const { toastMessage } = useVault();

  if (!toastMessage) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full max-w-md flex justify-center"
    >
      <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--text-primary)] text-[var(--text-inverse)] px-3.5 py-2 text-xs font-medium animate-kura-enter">
        <CheckCircle size={15} weight="fill" className="shrink-0 opacity-90" />
        <span>{toastMessage}</span>
      </div>
    </div>
  );
};

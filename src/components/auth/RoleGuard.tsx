'use client';

import { LockKey } from '@phosphor-icons/react';
import React from 'react';
import { useVault } from '../../context/VaultContext';
import {
  canAccessTab,
  canPerformAction,
  resolveCurrentRole,
  type VaultActionPermission,
} from '../../lib/permissions';
import type { NavTab } from '../../types/vault';

interface RoleGuardProps {
  tab?: NavTab;
  action?: VaultActionPermission;
  fallback?: React.ReactNode;
  showDeniedPage?: boolean;
  children: React.ReactNode;
}

/**
 * RoleGuard (relguard) — Scaffolded wrapper for future page/button access control.
 * Currently allows all tabs and actions by default; ready for RBAC policies later.
 */
export const RoleGuard: React.FC<RoleGuardProps> = ({
  tab,
  action,
  fallback = null,
  showDeniedPage = false,
  children,
}) => {
  const { authUser } = useVault();
  const role = resolveCurrentRole(authUser?.username);

  const tabAllowed = tab ? canAccessTab(role, tab) : true;
  const actionAllowed = action ? canPerformAction(role, action) : true;

  if (!tabAllowed || !actionAllowed) {
    if (showDeniedPage) {
      return (
        <div className="kura-card p-10 text-center space-y-2 max-w-md mx-auto mt-10">
          <LockKey size={28} weight="bold" className="mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-semibold">ไม่มีสิทธิ์เข้าถึงส่วนนี้</div>
          <p className="text-xs text-[var(--text-muted)]">
            บัญชีของคุณยังไม่ได้รับอนุญาตให้ใช้งานหน้าหรือคำสั่งนี้
          </p>
        </div>
      );
    }
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

import type { NavTab } from '../types/vault';

export type VaultRole = 'owner' | 'member' | 'viewer';

export type VaultActionPermission =
  | 'create'
  | 'edit'
  | 'delete'
  | 'export'
  | 'manage_settings';

export interface RolePolicy {
  allowedTabs: NavTab[];
  allowedActions: VaultActionPermission[];
}

const ALL_TABS: NavTab[] = [
  'overview',
  'passwords',
  'assets',
  'ledger',
  'cards',
  'subscriptions',
  'library',
  'settings',
];

const ALL_ACTIONS: VaultActionPermission[] = [
  'create',
  'edit',
  'delete',
  'export',
  'manage_settings',
];

/**
 * Future-ready Role Policy Map.
 * Currently all roles permit full access until multi-user RBAC is enabled.
 */
export const ROLE_POLICIES: Record<VaultRole, RolePolicy> = {
  owner: {
    allowedTabs: ALL_TABS,
    allowedActions: ALL_ACTIONS,
  },
  member: {
    allowedTabs: ALL_TABS,
    allowedActions: ALL_ACTIONS,
  },
  viewer: {
    allowedTabs: ALL_TABS,
    allowedActions: ALL_ACTIONS,
  },
};

export function resolveCurrentRole(_username?: string | null): VaultRole {
  return 'owner';
}

export function canAccessTab(role: VaultRole, tab: NavTab): boolean {
  return ROLE_POLICIES[role].allowedTabs.includes(tab);
}

export function canPerformAction(role: VaultRole, action: VaultActionPermission): boolean {
  return ROLE_POLICIES[role].allowedActions.includes(action);
}

import React, { useState } from 'react';

import {
  Shield,
  Plus,
  Edit3,
  Search,
  X,
  Key,
  Check,
  Minus,
  AlertCircle,
  UserPlus,
  Copy,
  Power,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { i18n, SupportedLocale, isRTL } from '@pulsefit/i18n';
import { API_ENDPOINTS, COLORS } from '@pulsefit/constants';
import Sidebar from '@/components/Sidebar';

// ── Types ────────────────────────────────────────────────────────────────────

interface UserRecord {
  id: string;
  email: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  is_verified: boolean;
  gym_id: string | null;
}


// ── API helpers ──────────────────────────────────────────────────────────────

const API_BASE = 'http://localhost:8000';

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// ── Role styling ─────────────────────────────────────────────────────────────

const roleBadgeStyles: Record<string, { bg: string; text: string; label: string }> = {
  super_admin: { bg: 'rgba(204,255,0,0.12)', text: COLORS.ACCENT_VOLT, label: 'Super Admin' },
  admin: { bg: 'rgba(0,229,255,0.12)', text: COLORS.ACCENT_CYAN, label: 'Admin' },
  trainer: { bg: 'rgba(59,130,246,0.12)', text: COLORS.STATE_INFO, label: 'Trainer' },
  receptionist: { bg: 'rgba(168,85,247,0.12)', text: '#A855F7', label: 'Receptionist' },
  member: { bg: 'rgba(139,147,168,0.12)', text: COLORS.TEXT_SECONDARY, label: 'Member' },
};

// ── Role Permissions Matrix Data ─────────────────────────────────────────────

const permissionFeatures = [
  'Manage Members',
  'Manage Trainers',
  'View Analytics',
  'Manage Billing',
  'Manage Users',
  'View Classes',
  'Book Classes',
  'Manage Settings',
  'View Own Profile',
];

const permissionMatrix: Record<string, boolean[]> = {
  super_admin: [true, true, true, true, true, true, true, true, true],
  admin: [true, true, true, true, false, true, true, true, true],
  trainer: [true, false, false, false, false, true, true, false, true],
  receptionist: [true, false, false, true, false, true, false, false, true],
  member: [false, false, false, false, false, false, true, false, true],
};

// ── Main Page Component ──────────────────────────────────────────────────────

export default function UsersPage() {
  const [activeTab, setActiveTab] = useState<'users' | 'permissions'>('users');
  const locale = (i18n.language || 'en') as SupportedLocale;
  const rtl = isRTL(locale);

  return (
    <div className={`flex min-h-screen bg-bgPrimary ${rtl ? 'flex-row-reverse' : ''}`}>
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="px-8 pt-8 pb-4">
          <div className="flex items-center gap-3 mb-1">
            <Shield className="h-7 w-7 text-volt" />
            <h1 className="text-2xl font-bold text-textPrimary">User Management</h1>
          </div>
          <p className="text-textSecondary text-sm ml-10">
            Manage staff accounts, assign roles, and control access permissions.
          </p>
        </div>

        {/* Tabs */}
        <div className="px-8 mb-6">
          <div className="flex gap-1 p-1 rounded-xl bg-bgSecondary border border-default w-fit">
            <button
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === 'users'
                  ? 'bg-volt/10 text-volt border border-volt/20'
                  : 'text-textSecondary hover:text-textPrimary hover:bg-bgElevated/50 border border-transparent'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              Staff Users
            </button>
            <button
              onClick={() => setActiveTab('permissions')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === 'permissions'
                  ? 'bg-volt/10 text-volt border border-volt/20'
                  : 'text-textSecondary hover:text-textPrimary hover:bg-bgElevated/50 border border-transparent'
              }`}
            >
              <Shield className="h-4 w-4" />
              Role Permissions
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="px-8 pb-8">
          {activeTab === 'users' && <UsersListTab />}
          {activeTab === 'permissions' && <PermissionsMatrixTab />}
        </div>
      </main>
    </div>
  );
}

// ── Users List Tab ───────────────────────────────────────────────────────────

function UsersListTab() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editDrawerUser, setEditDrawerUser] = useState<UserRecord | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const { data: usersData, isLoading, error } = useQuery({
    queryKey: ['staff-users'],
    queryFn: () => apiFetch<{ items: UserRecord[]; total: number }>(API_ENDPOINTS.USERS),
  });

  const deactivateMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiFetch(`${API_ENDPOINTS.USERS}/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['staff-users'] }),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiFetch<{ temp_password: string }>(API_ENDPOINTS.USERS_RESET_PASSWORD(id), { method: 'POST' });
    },
    onSuccess: (data) => {
      setTempPassword((data as { temp_password: string }).temp_password || 'TempPass123!');
    },
  });

  const users = usersData?.items || [];
  const filteredUsers = users.filter((u) =>
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-16 rounded-xl bg-bgElevated animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="h-12 w-12 text-danger mb-4" />
        <p className="text-textPrimary font-semibold text-lg">Unable to load users</p>
        <p className="text-textSecondary text-sm mt-1">Please check your connection and try again.</p>
      </div>
    );
  }

  return (
    <>
      {/* Action Bar */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-textMuted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by email…"
            className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-bgSecondary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
            aria-label="Search users by email"
          />
        </div>
        <button
          onClick={() => setCreateModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-volt text-bgPrimary font-semibold text-sm hover:brightness-110 transition-all"
          aria-label="Add new staff user"
        >
          <Plus className="h-4 w-4" />
          Add User
        </button>
      </div>

      {/* Users Table */}
      {filteredUsers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-bgSecondary rounded-2xl border border-default">
          <UserPlus className="h-14 w-14 text-textMuted mb-4" />
          <p className="text-textPrimary font-semibold text-lg">
            {searchQuery ? 'No users match your search' : 'No staff users yet'}
          </p>
          <p className="text-textSecondary text-sm mt-1">
            {searchQuery ? 'Try adjusting your search query.' : 'Create your first staff user to get started.'}
          </p>
        </div>
      ) : (
        <div className="bg-bgSecondary rounded-2xl border border-default overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-default">
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Email</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Phone</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Role</th>
                <th className="text-center text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Status</th>
                <th className="text-right text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => {
                const roleStyle = roleBadgeStyles[user.role] || roleBadgeStyles.member!;
                return (
                  <tr key={user.id} className="border-b border-subtle hover:bg-bgElevated/30 transition-colors">
                    <td className="px-5 py-4">
                      <p className="text-textPrimary font-semibold text-sm">{user.email}</p>
                      <p className="text-textMuted text-xs mt-0.5">ID: {user.id.slice(0, 8)}…</p>
                    </td>
                    <td className="px-5 py-4 text-textSecondary text-sm">
                      {user.phone || '—'}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold"
                        style={{ backgroundColor: roleStyle.bg, color: roleStyle.text }}
                      >
                        {roleStyle.label}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        user.is_active
                          ? 'bg-success/10 text-success'
                          : 'bg-bgElevated text-textMuted'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${user.is_active ? 'bg-success' : 'bg-textMuted'}`} />
                        {user.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setEditDrawerUser(user)}
                          className="p-2 rounded-lg hover:bg-bgElevated text-textSecondary hover:text-volt transition-colors"
                          aria-label={`Edit user ${user.email}`}
                          title="Edit user"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => resetPasswordMutation.mutate(user.id)}
                          className="p-2 rounded-lg hover:bg-bgElevated text-textSecondary hover:text-cyan transition-colors"
                          aria-label={`Reset password for ${user.email}`}
                          title="Reset password"
                        >
                          <Key className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to deactivate ${user.email}? They will lose access immediately.`)) {
                              deactivateMutation.mutate(user.id);
                            }
                          }}
                          className="p-2 rounded-lg hover:bg-danger/10 text-textSecondary hover:text-danger transition-colors"
                          aria-label={`Deactivate user ${user.email}`}
                          title="Deactivate user"
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Temp Password Display Modal */}
      {tempPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setTempPassword(null)} />
          <div className="relative bg-bgSecondary rounded-2xl border border-default p-8 max-w-sm w-full mx-4 shadow-2xl">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-volt/10 flex items-center justify-center mx-auto mb-4">
                <Key className="h-6 w-6 text-volt" />
              </div>
              <h3 className="text-lg font-bold text-textPrimary mb-2">Password Reset Successful</h3>
              <p className="text-sm text-textSecondary mb-4">Share this temporary password securely with the user. They should change it on first login.</p>
              <div className="flex items-center gap-2 bg-bgPrimary rounded-lg border border-volt/20 px-4 py-3">
                <code className="flex-1 text-volt font-mono text-lg font-bold tracking-wider">{tempPassword}</code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(tempPassword);
                  }}
                  className="p-2 rounded-lg hover:bg-bgElevated text-textSecondary hover:text-volt transition-colors"
                  aria-label="Copy password to clipboard"
                  title="Copy to clipboard"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              <button
                onClick={() => setTempPassword(null)}
                className="mt-5 w-full py-2.5 rounded-lg border border-default text-textSecondary font-semibold text-sm hover:bg-bgElevated transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {createModalOpen && (
        <CreateUserModal onClose={() => setCreateModalOpen(false)} />
      )}

      {/* Edit User Drawer */}
      {editDrawerUser && (
        <EditUserDrawer user={editDrawerUser} onClose={() => setEditDrawerUser(null)} />
      )}
    </>
  );
}

// ── Create User Modal ────────────────────────────────────────────────────────

function CreateUserModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    role: 'trainer',
  });

  const mutation = useMutation({
    mutationFn: async (data: typeof form) => {
      return apiFetch(API_ENDPOINTS.USERS, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-users'] });
      onClose();
    },
  });

  const roleDescriptions: Record<string, string> = {
    admin: 'Full access to all gym operations, members, billing, and analytics.',
    trainer: 'Can view members, manage own sessions, and view class schedules.',
    receptionist: 'Can create/view members, mark attendance, and view payment status.',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-bgSecondary rounded-2xl border border-default p-0 max-w-lg w-full mx-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-default sticky top-0 bg-bgSecondary z-10">
          <h2 className="text-lg font-bold text-textPrimary">Create Staff User</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-bgElevated text-textSecondary" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <div className="px-6 py-5 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-textSecondary mb-1.5">First Name *</label>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
                aria-label="First name"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-textSecondary mb-1.5">Last Name *</label>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
                aria-label="Last name"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Email Address *</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              aria-label="Email address"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Phone</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              placeholder="+91XXXXXXXXXX"
              aria-label="Phone number"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Temporary Password *</label>
            <input
              type="text"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              placeholder="Min 8 chars, 1 uppercase, 1 number, 1 special"
              aria-label="Temporary password"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Role *</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              aria-label="User role"
            >
              <option value="admin">Admin</option>
              <option value="trainer">Trainer</option>
              <option value="receptionist">Receptionist</option>
            </select>
            {roleDescriptions[form.role] && (
              <p className="text-xs text-textMuted mt-1.5 italic">{roleDescriptions[form.role]}</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-default flex items-center gap-3 sticky bottom-0 bg-bgSecondary">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-default text-textSecondary font-semibold text-sm">
            Cancel
          </button>
          <button
            onClick={() => mutation.mutate(form)}
            disabled={!form.email || !form.first_name || !form.password || mutation.isPending}
            className="flex-1 px-4 py-2.5 rounded-lg bg-volt text-bgPrimary font-semibold text-sm hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mutation.isPending ? 'Creating…' : 'Create User'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Edit User Drawer ─────────────────────────────────────────────────────────

function EditUserDrawer({ user, onClose }: { user: UserRecord; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState(user.role);
  const [isActive, setIsActive] = useState(user.is_active);

  const mutation = useMutation({
    mutationFn: async () => {
      return apiFetch(`${API_ENDPOINTS.USERS}/${user.id}`, {
        method: 'PUT',
        body: JSON.stringify({ role, is_active: isActive }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-users'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute right-0 top-0 h-full w-full max-w-md bg-bgSecondary border-l border-default shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-default">
          <h2 className="text-lg font-bold text-textPrimary">Edit User</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-bgElevated text-textSecondary" aria-label="Close drawer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* User Info */}
          <div className="bg-bgPrimary rounded-xl p-4 border border-subtle">
            <p className="text-textPrimary font-semibold">{user.email}</p>
            <p className="text-textMuted text-xs mt-1">User ID: {user.id}</p>
          </div>

          {/* Role */}
          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              aria-label="Change user role"
            >
              <option value="super_admin">Super Admin</option>
              <option value="admin">Admin</option>
              <option value="trainer">Trainer</option>
              <option value="receptionist">Receptionist</option>
              <option value="member">Member</option>
            </select>
          </div>

          {/* Active Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-textSecondary">Account Active</p>
              <p className="text-xs text-textMuted">Inactive accounts cannot log in.</p>
            </div>
            <button
              onClick={() => setIsActive(!isActive)}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                isActive ? 'bg-success/30' : 'bg-bgElevated'
              }`}
              role="switch"
              aria-checked={isActive}
              aria-label="Toggle account active status"
            >
              <span className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                isActive ? 'left-6 bg-success' : 'left-0.5 bg-textMuted'
              }`} />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-default flex items-center gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-default text-textSecondary font-semibold text-sm">
            Cancel
          </button>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="flex-1 px-4 py-2.5 rounded-lg bg-volt text-bgPrimary font-semibold text-sm hover:brightness-110 disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Permissions Matrix Tab ───────────────────────────────────────────────────

function PermissionsMatrixTab() {
  const roles = ['super_admin', 'admin', 'trainer', 'receptionist', 'member'] as const;

  return (
    <div className="bg-bgSecondary rounded-2xl border border-default overflow-hidden">
      <div className="px-5 py-4 border-b border-default">
        <h3 className="text-sm font-bold text-textPrimary">Role Access Matrix</h3>
        <p className="text-xs text-textMuted mt-0.5">Overview of what each role can access across the platform.</p>
      </div>
      <table className="w-full">
        <thead>
          <tr className="border-b border-default">
            <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Feature</th>
            {roles.map((role) => {
              const style = roleBadgeStyles[role]!;
              return (
                <th key={role} className="text-center text-xs font-semibold uppercase tracking-wider px-3 py-3" style={{ color: style.text }}>
                  {style.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {permissionFeatures.map((feature, fi) => (
            <tr key={feature} className="border-b border-subtle hover:bg-bgElevated/20 transition-colors">
              <td className="px-5 py-3 text-textPrimary text-sm font-medium">{feature}</td>
              {roles.map((role) => {
                const has = permissionMatrix[role]?.[fi] ?? false;
                return (
                  <td key={role} className="text-center px-3 py-3">
                    {has ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success/10">
                        <Check className="h-3.5 w-3.5 text-success" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-6 h-6">
                        <Minus className="h-3.5 w-3.5 text-textMuted" />
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

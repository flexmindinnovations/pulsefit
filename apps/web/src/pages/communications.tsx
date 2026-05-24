import React, { useState, useCallback } from 'react';

import {
  MessageSquare,
  Plus,
  Edit3,
  Trash2,
  ChevronDown,
  ChevronRight,
  X,
  Power,
  Clock,
  Mail,
  Smartphone,
  AlertCircle,
  Check,
  Download,
  Filter,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { i18n, SupportedLocale, isRTL, LOCALE_LABELS } from '@pulsefit/i18n';
import {
  API_ENDPOINTS,
  COLORS,
} from '@pulsefit/constants';
import Sidebar from '@/components/Sidebar';

// ── Types ────────────────────────────────────────────────────────────────────

interface CommunicationRule {
  id: string;
  name: string;
  trigger_type: string;
  trigger_value: number;
  channel: string;
  template_key: string;
  is_active: boolean;
  created_at: string;
}

interface MessageTemplate {
  id: string;
  key: string;
  language: string;
  title: string;
  body_template: string;
  created_at: string;
  updated_at: string | null;
}

interface CommunicationLog {
  id: string;
  member_id: string;
  member_name?: string;
  channel: string;
  status: string;
  payload_snapshot: Record<string, unknown>;
  failure_reason: string | null;
  sent_at: string;
}

interface RuleFormData {
  name: string;
  trigger_type: string;
  trigger_value: number;
  channel: string;
  template_key: string;
  is_active: boolean;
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

// ── Component Helpers ────────────────────────────────────────────────────────

const triggerTypeLabels: Record<string, string> = {
  expiry_days: 'Membership Expiring',
  attendance_gap: 'Attendance Drop',
  birthday: 'Birthday',
  manual: 'Manual Trigger',
};

const channelIcons: Record<string, React.ReactNode> = {
  whatsapp: <Smartphone className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  push: <Smartphone className="h-4 w-4" />,
  sms: <MessageSquare className="h-4 w-4" />,
};

const statusColors: Record<string, string> = {
  sent: COLORS.STATE_SUCCESS,
  failed: COLORS.STATE_ERROR,
  pending: COLORS.STATE_WARNING,
};

// ── Main Page Component ──────────────────────────────────────────────────────

export default function CommunicationsPage() {
  const [activeTab, setActiveTab] = useState<'rules' | 'templates' | 'logs'>('rules');
  const locale = (i18n.language || 'en') as SupportedLocale;
  const rtl = isRTL(locale);

  const tabs = [
    { key: 'rules' as const, label: 'Automation Rules', icon: Power },
    { key: 'templates' as const, label: 'Message Templates', icon: MessageSquare },
    { key: 'logs' as const, label: 'Delivery Log', icon: Clock },
  ];

  return (
    <div className={`flex min-h-screen bg-bgPrimary ${rtl ? 'flex-row-reverse' : ''}`}>
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="px-8 pt-8 pb-4">
          <div className="flex items-center gap-3 mb-1">
            <MessageSquare className="h-7 w-7 text-volt" />
            <h1 className="text-2xl font-bold text-textPrimary">Communications Hub</h1>
          </div>
          <p className="text-textSecondary text-sm ml-10">
            Manage automated messaging rules, templates across languages, and delivery tracking.
          </p>
        </div>

        {/* Tabs */}
        <div className="px-8 mb-6">
          <div className="flex gap-1 p-1 rounded-xl bg-bgSecondary border border-default w-fit">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                    activeTab === tab.key
                      ? 'bg-volt/10 text-volt border border-volt/20'
                      : 'text-textSecondary hover:text-textPrimary hover:bg-bgElevated/50 border border-transparent'
                  }`}
                  aria-label={tab.label}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Content */}
        <div className="px-8 pb-8">
          {activeTab === 'rules' && <RulesTab />}
          {activeTab === 'templates' && <TemplatesTab />}
          {activeTab === 'logs' && <DeliveryLogTab />}
        </div>
      </main>
    </div>
  );
}

// ── Tab 1: Automation Rules ──────────────────────────────────────────────────

function RulesTab() {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<CommunicationRule | null>(null);

  const { data: rulesData, isLoading, error } = useQuery({
    queryKey: ['comm-rules'],
    queryFn: () => apiFetch<{ items: CommunicationRule[] }>(API_ENDPOINTS.COMM_RULES),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      return apiFetch(`${API_ENDPOINTS.COMM_RULES}/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comm-rules'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiFetch(`${API_ENDPOINTS.COMM_RULES}/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comm-rules'] }),
  });

  const rules = rulesData?.items || [];

  const handleEdit = (rule: CommunicationRule) => {
    setEditingRule(rule);
    setDrawerOpen(true);
  };

  const handleCreate = () => {
    setEditingRule(null);
    setDrawerOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 rounded-xl bg-bgElevated animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="h-12 w-12 text-danger mb-4" />
        <p className="text-textPrimary font-semibold text-lg">Unable to load automation rules</p>
        <p className="text-textSecondary text-sm mt-1">Please check your connection and try again.</p>
      </div>
    );
  }

  return (
    <>
      {/* Action Bar */}
      <div className="flex items-center justify-between mb-6">
        <p className="text-textSecondary text-sm">{rules.length} rule{rules.length !== 1 ? 's' : ''} configured</p>
        <button
          onClick={handleCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-volt text-bgPrimary font-semibold text-sm hover:brightness-110 transition-all"
          aria-label="Create new automation rule"
        >
          <Plus className="h-4 w-4" />
          New Rule
        </button>
      </div>

      {/* Rules Table */}
      {rules.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-bgSecondary rounded-2xl border border-default">
          <Power className="h-14 w-14 text-textMuted mb-4" />
          <p className="text-textPrimary font-semibold text-lg">No automation rules yet</p>
          <p className="text-textSecondary text-sm mt-1 max-w-md">
            Create your first rule to automate WhatsApp, email, and push notifications to members.
          </p>
          <button
            onClick={handleCreate}
            className="mt-6 flex items-center gap-2 px-5 py-2.5 rounded-lg bg-volt text-bgPrimary font-semibold text-sm"
          >
            <Plus className="h-4 w-4" />
            Create First Rule
          </button>
        </div>
      ) : (
        <div className="bg-bgSecondary rounded-2xl border border-default overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-default">
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Rule Name</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Trigger</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Channel</th>
                <th className="text-center text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Status</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Created</th>
                <th className="text-right text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="border-b border-subtle hover:bg-bgElevated/30 transition-colors">
                  <td className="px-5 py-4">
                    <p className="text-textPrimary font-semibold text-sm">{rule.name}</p>
                    <p className="text-textMuted text-xs mt-0.5">Template: {rule.template_key}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-textSecondary text-sm">
                      {triggerTypeLabels[rule.trigger_type] || rule.trigger_type}
                    </span>
                    <span className="text-cyan text-xs ml-2">({rule.trigger_value} days)</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-bgElevated border border-default text-xs font-medium text-textSecondary capitalize">
                      {channelIcons[rule.channel]}
                      {rule.channel}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <button
                      onClick={() => toggleMutation.mutate({ id: rule.id, is_active: !rule.is_active })}
                      className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${
                        rule.is_active ? 'bg-volt/30' : 'bg-bgElevated'
                      }`}
                      aria-label={`Toggle rule ${rule.name} ${rule.is_active ? 'off' : 'on'}`}
                      title={rule.is_active ? 'Active — click to disable' : 'Disabled — click to enable'}
                    >
                      <span
                        className={`absolute top-0.5 w-4 h-4 rounded-full transition-all duration-200 ${
                          rule.is_active ? 'left-5 bg-volt' : 'left-0.5 bg-textMuted'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-5 py-4 text-textSecondary text-sm">
                    {new Date(rule.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => handleEdit(rule)}
                        className="p-2 rounded-lg hover:bg-bgElevated text-textSecondary hover:text-volt transition-colors"
                        aria-label={`Edit rule ${rule.name}`}
                        title="Edit rule"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm('Are you sure you want to delete this rule? This action cannot be undone.')) {
                            deleteMutation.mutate(rule.id);
                          }
                        }}
                        className="p-2 rounded-lg hover:bg-danger/10 text-textSecondary hover:text-danger transition-colors"
                        aria-label={`Delete rule ${rule.name}`}
                        title="Delete rule"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Drawer */}
      {drawerOpen && (
        <RuleDrawer
          rule={editingRule}
          onClose={() => {
            setDrawerOpen(false);
            setEditingRule(null);
          }}
        />
      )}
    </>
  );
}

// ── Rule Create/Edit Drawer ──────────────────────────────────────────────────

function RuleDrawer({ rule, onClose }: { rule: CommunicationRule | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const isEditing = !!rule;

  const [form, setForm] = useState<RuleFormData>({
    name: rule?.name || '',
    trigger_type: rule?.trigger_type || 'expiry_days',
    trigger_value: rule?.trigger_value || 7,
    channel: rule?.channel || 'whatsapp',
    template_key: rule?.template_key || '',
    is_active: rule?.is_active ?? true,
  });

  const mutation = useMutation({
    mutationFn: async (data: RuleFormData) => {
      const url = isEditing ? `${API_ENDPOINTS.COMM_RULES}/${rule.id}` : API_ENDPOINTS.COMM_RULES;
      const method = isEditing ? 'PUT' : 'POST';
      return apiFetch(url, { method, body: JSON.stringify(data) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comm-rules'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div className="absolute right-0 top-0 h-full w-full max-w-md bg-bgSecondary border-l border-default shadow-2xl flex flex-col animate-slide-in-right">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-default">
          <h2 className="text-lg font-bold text-textPrimary">
            {isEditing ? 'Edit Rule' : 'Create Automation Rule'}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-bgElevated text-textSecondary" aria-label="Close drawer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Rule Name */}
          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Rule Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50 focus:border-volt/30"
              placeholder="e.g., 7-Day Expiry Warning"
              aria-label="Rule name"
            />
          </div>

          {/* Trigger Type */}
          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Trigger Type</label>
            <select
              value={form.trigger_type}
              onChange={(e) => setForm({ ...form, trigger_type: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              aria-label="Trigger type"
            >
              <option value="expiry_days">Membership Expiring</option>
              <option value="attendance_gap">Attendance Drop</option>
              <option value="birthday">Birthday</option>
              <option value="manual">Manual Trigger</option>
            </select>
          </div>

          {/* Trigger Value */}
          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">
              Trigger Value <span className="text-textMuted font-normal">(days)</span>
            </label>
            <input
              type="number"
              value={form.trigger_value}
              onChange={(e) => setForm({ ...form, trigger_value: parseInt(e.target.value) || 0 })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              min={1}
              max={365}
              aria-label="Trigger value in days"
            />
          </div>

          {/* Channel */}
          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Delivery Channel</label>
            <select
              value={form.channel}
              onChange={(e) => setForm({ ...form, channel: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              aria-label="Delivery channel"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="push">Push Notification</option>
              <option value="sms">SMS</option>
            </select>
          </div>

          {/* Template Key */}
          <div>
            <label className="block text-sm font-semibold text-textSecondary mb-1.5">Template Key</label>
            <input
              type="text"
              value={form.template_key}
              onChange={(e) => setForm({ ...form, template_key: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-bgPrimary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
              placeholder="e.g., expiry_warning"
              aria-label="Template key"
            />
          </div>

          {/* Active Toggle */}
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-textSecondary">Active</label>
            <button
              onClick={() => setForm({ ...form, is_active: !form.is_active })}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                form.is_active ? 'bg-volt/30' : 'bg-bgElevated'
              }`}
              role="switch"
              aria-checked={form.is_active}
              aria-label="Toggle rule active state"
            >
              <span className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                form.is_active ? 'left-6 bg-volt' : 'left-0.5 bg-textMuted'
              }`} />
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-default flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-lg border border-default text-textSecondary font-semibold text-sm hover:bg-bgElevated transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => mutation.mutate(form)}
            disabled={!form.name || !form.template_key || mutation.isPending}
            className="flex-1 px-4 py-2.5 rounded-lg bg-volt text-bgPrimary font-semibold text-sm hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mutation.isPending ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Rule'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Tab 2: Message Templates ─────────────────────────────────────────────────

function TemplatesTab() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');

  const { data: templatesData, isLoading, error } = useQuery({
    queryKey: ['comm-templates'],
    queryFn: () => apiFetch<{ items: MessageTemplate[] }>(API_ENDPOINTS.COMM_TEMPLATES),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, body_template }: { id: string; body_template: string }) => {
      return apiFetch(`${API_ENDPOINTS.COMM_TEMPLATES}/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ body_template }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comm-templates'] });
      setEditingId(null);
    },
  });

  const templates = templatesData?.items || [];
  const languages = ['en', 'hi', 'mr', 'ur'] as const;
  const languageLabels = LOCALE_LABELS;

  // Group templates by key
  const templatesByKey = templates.reduce<Record<string, MessageTemplate[]>>((acc, tpl) => {
    if (!acc[tpl.key]) acc[tpl.key] = [];
    acc[tpl.key]!.push(tpl);
    return acc;
  }, {});

  if (isLoading) {
    return (
      <div className="grid grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-32 rounded-xl bg-bgElevated animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="h-12 w-12 text-danger mb-4" />
        <p className="text-textPrimary font-semibold text-lg">Unable to load templates</p>
        <p className="text-textSecondary text-sm mt-1">Please check your connection and try again.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Language Column Headers */}
      <div className="grid grid-cols-4 gap-4">
        {languages.map((lang) => (
          <div key={lang} className="text-center">
            <p className={`text-sm font-bold text-volt ${lang === 'ur' ? 'text-right font-urdu' : ''}`}>
              {languageLabels[lang]}
            </p>
            <p className="text-xs text-textMuted uppercase mt-0.5">{lang.toUpperCase()}</p>
          </div>
        ))}
      </div>

      {/* Template Groups */}
      {Object.entries(templatesByKey).length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-bgSecondary rounded-2xl border border-default">
          <MessageSquare className="h-14 w-14 text-textMuted mb-4" />
          <p className="text-textPrimary font-semibold text-lg">No message templates yet</p>
          <p className="text-textSecondary text-sm mt-1">Templates will appear here once created via the API.</p>
        </div>
      ) : (
        Object.entries(templatesByKey).map(([key, keyTemplates]) => (
          <div key={key}>
            <h3 className="text-sm font-bold text-textPrimary mb-3 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-volt" />
              {key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </h3>
            <div className="grid grid-cols-4 gap-4">
              {languages.map((lang) => {
                const tpl = keyTemplates.find((t) => t.language === lang);
                if (!tpl) {
                  return (
                    <div key={lang} className="p-4 rounded-xl bg-bgSecondary border border-dashed border-default flex items-center justify-center">
                      <p className="text-textMuted text-xs italic">No template for {languageLabels[lang]}</p>
                    </div>
                  );
                }

                const isEditing = editingId === tpl.id;

                return (
                  <div
                    key={tpl.id}
                    className={`p-4 rounded-xl bg-bgSecondary border border-default hover:border-volt/20 transition-colors ${
                      lang === 'ur' ? 'text-right' : ''
                    }`}
                  >
                    <p className="text-xs font-semibold text-cyan mb-2">{tpl.title}</p>
                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                          rows={4}
                          className="w-full px-3 py-2 rounded-lg bg-bgPrimary border border-volt/30 text-textPrimary text-xs resize-none focus:outline-none focus:ring-2 focus:ring-volt/50"
                          dir={lang === 'ur' ? 'rtl' : 'ltr'}
                          aria-label={`Edit template for ${languageLabels[lang]}`}
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => updateMutation.mutate({ id: tpl.id, body_template: editBody })}
                            className="flex-1 px-3 py-1.5 rounded-lg bg-volt text-bgPrimary text-xs font-semibold"
                            disabled={updateMutation.isPending}
                          >
                            {updateMutation.isPending ? 'Saving…' : 'Save'}
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 rounded-lg border border-default text-textSecondary text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-textSecondary text-xs leading-relaxed line-clamp-4">
                          {tpl.body_template}
                        </p>
                        <button
                          onClick={() => {
                            setEditingId(tpl.id);
                            setEditBody(tpl.body_template);
                          }}
                          className="mt-3 flex items-center gap-1 text-xs text-volt hover:underline"
                          aria-label={`Edit ${key} template for ${languageLabels[lang]}`}
                          title="Edit template body"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

// ── Tab 3: Delivery Log ──────────────────────────────────────────────────────

function DeliveryLogTab() {
  const [channelFilter, setChannelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const queryParams = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (channelFilter !== 'all') queryParams.set('channel', channelFilter);
  if (statusFilter !== 'all') queryParams.set('status', statusFilter);

  const { data: logsData, isLoading, error } = useQuery({
    queryKey: ['comm-logs', channelFilter, statusFilter, page],
    queryFn: () => apiFetch<{ items: CommunicationLog[]; total: number }>(`${API_ENDPOINTS.COMM_LOGS}?${queryParams}`),
  });

  const logs = logsData?.items || [];
  const totalPages = Math.ceil((logsData?.total || 0) / pageSize);

  const exportCSV = useCallback(() => {
    const headers = ['Date', 'Member', 'Channel', 'Status', 'Failure Reason'];
    const rows = logs.map((log) => [
      new Date(log.sent_at).toLocaleString(),
      log.member_name || log.member_id,
      log.channel,
      log.status,
      log.failure_reason || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `delivery-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [logs]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-14 rounded-xl bg-bgElevated animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="h-12 w-12 text-danger mb-4" />
        <p className="text-textPrimary font-semibold text-lg">Unable to load delivery logs</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-textSecondary" />
          <span className="text-sm text-textSecondary font-medium">Filters:</span>
        </div>
        <select
          value={channelFilter}
          onChange={(e) => { setChannelFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-bgSecondary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
          aria-label="Filter by channel"
        >
          <option value="all">All Channels</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="email">Email</option>
          <option value="push">Push</option>
          <option value="sms">SMS</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-bgSecondary border border-default text-textPrimary text-sm focus:outline-none focus:ring-2 focus:ring-volt/50"
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
          <option value="pending">Pending</option>
        </select>
        <div className="ml-auto">
          <button
            onClick={exportCSV}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-default text-textSecondary text-sm hover:bg-bgElevated hover:text-textPrimary transition-colors"
            aria-label="Export delivery log as CSV"
            title="Export to CSV"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Log Table */}
      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-bgSecondary rounded-2xl border border-default">
          <Clock className="h-14 w-14 text-textMuted mb-4" />
          <p className="text-textPrimary font-semibold text-lg">No delivery records found</p>
          <p className="text-textSecondary text-sm mt-1">Try adjusting your filters or send a test message.</p>
        </div>
      ) : (
        <div className="bg-bgSecondary rounded-2xl border border-default overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-default">
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3 w-8" />
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Date</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Member</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Channel</th>
                <th className="text-left text-textSecondary text-xs font-semibold uppercase tracking-wider px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <React.Fragment key={log.id}>
                  <tr
                    className="border-b border-subtle hover:bg-bgElevated/30 transition-colors cursor-pointer"
                    onClick={() => setExpandedRow(expandedRow === log.id ? null : log.id)}
                    aria-expanded={expandedRow === log.id}
                  >
                    <td className="px-5 py-3.5">
                      {expandedRow === log.id ? (
                        <ChevronDown className="h-4 w-4 text-textMuted" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-textMuted" />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-textSecondary text-sm">
                      {new Date(log.sent_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      <span className="text-textMuted text-xs ml-2">
                        {new Date(log.sent_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-textPrimary text-sm font-medium">
                      {log.member_name || log.member_id.slice(0, 8)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-textSecondary text-sm capitalize">
                        {channelIcons[log.channel]}
                        {log.channel}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold capitalize"
                        style={{
                          color: statusColors[log.status] || COLORS.TEXT_SECONDARY,
                          backgroundColor: `${statusColors[log.status] || COLORS.TEXT_SECONDARY}15`,
                        }}
                      >
                        {log.status === 'sent' && <Check className="h-3 w-3" />}
                        {log.status === 'failed' && <X className="h-3 w-3" />}
                        {log.status === 'pending' && <Clock className="h-3 w-3" />}
                        {log.status}
                      </span>
                    </td>
                  </tr>
                  {/* Expanded Row */}
                  {expandedRow === log.id && (
                    <tr className="bg-bgPrimary/50">
                      <td colSpan={5} className="px-8 py-4">
                        <div className="space-y-2">
                          <div>
                            <p className="text-xs font-semibold text-textSecondary mb-1">Message Preview</p>
                            <p className="text-sm text-textPrimary bg-bgElevated rounded-lg p-3 border border-subtle">
                              {typeof log.payload_snapshot === 'object' && log.payload_snapshot?.body
                                ? String(log.payload_snapshot.body)
                                : JSON.stringify(log.payload_snapshot, null, 2)}
                            </p>
                          </div>
                          {log.failure_reason && (
                            <div>
                              <p className="text-xs font-semibold text-danger mb-1">Failure Reason</p>
                              <p className="text-sm text-danger bg-danger/5 rounded-lg p-3 border border-danger/20">
                                {log.failure_reason}
                              </p>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-default">
              <p className="text-xs text-textMuted">Page {page} of {totalPages}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-lg border border-default text-textSecondary text-xs disabled:opacity-40 hover:bg-bgElevated"
                  aria-label="Previous page"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 rounded-lg border border-default text-textSecondary text-xs disabled:opacity-40 hover:bg-bgElevated"
                  aria-label="Next page"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

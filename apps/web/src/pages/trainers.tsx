import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import {
  UserCheck,
  Plus,
  Edit3,
  Trash2,
  X,
  AlertCircle,
  Users,
  AlertTriangle,
  ChevronRight,
  Award,
  Calendar,
  UserMinus,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@pulsefit/api-client';
import { i18n, SupportedLocale, isRTL } from '@pulsefit/i18n';
import Sidebar from '@/components/Sidebar';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Trainer {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  bio: string | null;
  specializations: string[];
  certifications: string[];
  is_active: boolean;
  member_count?: number;
}

interface TrainerDetail extends Trainer {
  assigned_members: Array<{ id: string; name: string; assigned_date: string }>;
  session_history: Array<{ id: string; date: string; description: string; member_name: string }>;
}

interface TrainerFormState {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  bio: string;
  specializations: string[];
  certifications: string[];
  is_active: boolean;
}

// ── API Hooks ──────────────────────────────────────────────────────────────────

function useTrainers() {
  return useQuery<Trainer[]>({
    queryKey: ['trainers', 'list'],
    queryFn: async () => {
      const { data } = await apiClient.get('/trainers');
      return data ?? [];
    },
  });
}

function useTrainerDetail(id: string | null) {
  return useQuery<TrainerDetail>({
    queryKey: ['trainers', 'detail', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/trainers/${id}`);
      return data;
    },
    enabled: !!id,
  });
}

function useCreateTrainer() {
  const qc = useQueryClient();
  return useMutation<Trainer, Error, Omit<Trainer, 'id' | 'member_count'>>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post('/trainers', payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trainers'] }),
  });
}

function useUpdateTrainer(id: string) {
  const qc = useQueryClient();
  return useMutation<Trainer, Error, Partial<Trainer>>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.put(`/trainers/${id}`, payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trainers'] }),
  });
}

function useDeleteTrainer() {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/trainers/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trainers'] }),
  });
}

function useRemoveAssignment(trainerId: string) {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (memberId) => {
      await apiClient.delete(`/trainers/${trainerId}/assign/${memberId}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trainers'] });
    },
  });
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  'bg-volt/20 text-volt border-volt/30',
  'bg-electricCyan/20 text-electricCyan border-electricCyan/30',
  'bg-success/20 text-success border-success/30',
  'bg-purple-500/20 text-purple-400 border-purple-500/30',
];

function getAvatarClass(name: string): string {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

function getInitials(first: string, last: string): string {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();
}

// ── TagsInput Component ────────────────────────────────────────────────────────

interface TagsInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  label?: string;
  id?: string;
}

const TagsInput: React.FC<TagsInputProps> = ({ value, onChange, placeholder, label, id }) => {
  const [inputValue, setInputValue] = useState('');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && inputValue.trim()) {
      e.preventDefault();
      const tag = inputValue.trim().replace(/,$/, '');
      if (tag && !value.includes(tag)) onChange([...value, tag]);
      setInputValue('');
    } else if (e.key === 'Backspace' && !inputValue && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const removeTag = (tag: string) => onChange(value.filter((t) => t !== tag));

  return (
    <div>
      {label && <label htmlFor={id} className="block text-xs font-semibold text-textSecondary mb-1.5">{label}</label>}
      <div className="min-h-[42px] bg-bgPrimary border border-default rounded-lg px-3 py-2 flex flex-wrap gap-1.5 focus-within:outline-[2px] focus-within:outline-volt focus-within:outline-offset-2">
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 bg-volt/10 text-volt border border-volt/20 px-2 py-0.5 rounded text-xs font-semibold">
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              aria-label={`Remove ${tag}`}
              className="ml-0.5 hover:text-danger transition-colors"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={value.length === 0 ? placeholder : ''}
          className="flex-1 min-w-[120px] bg-transparent text-sm text-textPrimary focus:outline-none placeholder:text-textMuted"
        />
      </div>
      <p className="text-[10px] text-textMuted mt-1">Press Enter or comma to add</p>
    </div>
  );
};

// ── Skeleton ───────────────────────────────────────────────────────────────────

const TrainerCardSkeleton: React.FC = () => (
  <div className="bg-bgSecondary/60 border border-default rounded-xl p-5 animate-pulse">
    <div className="flex flex-col items-center mb-4">
      <div className="h-16 w-16 rounded-full bg-bgElevated mb-3" />
      <div className="h-4 bg-bgElevated rounded w-2/3 mb-2" />
      <div className="h-3 bg-bgElevated rounded w-1/2" />
    </div>
    <div className="flex gap-1 mb-3">
      <div className="h-5 bg-bgElevated rounded w-16" />
      <div className="h-5 bg-bgElevated rounded w-20" />
    </div>
    <div className="h-8 bg-bgElevated rounded w-full" />
  </div>
);

// ── Trainer Form Modal ─────────────────────────────────────────────────────────

interface TrainerFormModalProps {
  trainer: Trainer | null;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

const EMPTY_FORM: TrainerFormState = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  bio: '',
  specializations: [],
  certifications: [],
  is_active: true,
};

const TrainerFormModal: React.FC<TrainerFormModalProps> = ({ trainer, onClose, triggerRef }) => {
  const [form, setForm] = useState<TrainerFormState>(
    trainer
      ? {
          first_name: trainer.first_name,
          last_name: trainer.last_name,
          email: trainer.email,
          phone: trainer.phone,
          bio: trainer.bio ?? '',
          specializations: trainer.specializations ?? [],
          certifications: trainer.certifications ?? [],
          is_active: trainer.is_active,
        }
      : EMPTY_FORM
  );
  const [formError, setFormError] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);

  const createMutation = useCreateTrainer();
  const updateMutation = useUpdateTrainer(trainer?.id ?? '');

  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    modalRef.current?.focus();
    return () => { triggerRef.current?.focus(); };
  }, []);

  const validate = (): string | null => {
    if (!form.first_name.trim()) return 'First name is required.';
    if (!form.last_name.trim()) return 'Last name is required.';
    if (!form.email.trim()) return 'Email is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Enter a valid email address.';
    return null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { setFormError(err); return; }
    setFormError('');
    const payload = { ...form, bio: form.bio || null };
    if (trainer) {
      updateMutation.mutate(payload, { onSuccess: onClose, onError: (e) => setFormError(e.message) });
    } else {
      createMutation.mutate(payload as Omit<Trainer, 'id' | 'member_count'>, { onSuccess: onClose, onError: (e) => setFormError(e.message) });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bgPrimary/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trainer-modal-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="bg-bgSecondary border border-default rounded-xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto outline-none"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 id="trainer-modal-title" className="text-lg font-bold text-textPrimary flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-volt" />
            {trainer ? 'Edit Trainer' : 'Add Trainer'}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close trainer form"
            className="p-1.5 rounded-lg border border-default bg-bgElevated text-textSecondary hover:text-textPrimary transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {formError && (
          <div className="flex items-center gap-2 p-3 mb-4 bg-danger/10 border border-danger/20 rounded-lg text-xs text-textPrimary" role="alert" id="trainer-form-error">
            <AlertTriangle className="h-4 w-4 text-danger shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" aria-describedby={formError ? 'trainer-form-error' : undefined}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="trainer-fname" className="block text-xs font-semibold text-textSecondary mb-1.5">First Name *</label>
              <input
                id="trainer-fname"
                type="text"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                required
                aria-required="true"
                className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt focus:outline-offset-2"
              />
            </div>
            <div>
              <label htmlFor="trainer-lname" className="block text-xs font-semibold text-textSecondary mb-1.5">Last Name *</label>
              <input
                id="trainer-lname"
                type="text"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                required
                aria-required="true"
                className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt focus:outline-offset-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="trainer-email" className="block text-xs font-semibold text-textSecondary mb-1.5">Email *</label>
            <input
              id="trainer-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
              aria-required="true"
              className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt focus:outline-offset-2"
            />
          </div>

          <div>
            <label htmlFor="trainer-phone" className="block text-xs font-semibold text-textSecondary mb-1.5">Phone</label>
            <input
              id="trainer-phone"
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt focus:outline-offset-2"
            />
          </div>

          <div>
            <label htmlFor="trainer-bio" className="block text-xs font-semibold text-textSecondary mb-1.5">Bio</label>
            <textarea
              id="trainer-bio"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              rows={3}
              className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-[2px] focus:outline-volt focus:outline-offset-2 resize-none"
            />
          </div>

          <TagsInput
            id="trainer-specs"
            label="Specializations"
            value={form.specializations}
            onChange={(tags) => setForm({ ...form, specializations: tags })}
            placeholder="e.g. Weight Training, Yoga..."
          />

          <TagsInput
            id="trainer-certs"
            label="Certifications"
            value={form.certifications}
            onChange={(tags) => setForm({ ...form, certifications: tags })}
            placeholder="e.g. ACE, NASM..."
          />

          <div className="flex items-center gap-2 py-1">
            <input
              id="trainer-active"
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="accent-volt h-4 w-4"
            />
            <label htmlFor="trainer-active" className="text-sm text-textPrimary cursor-pointer font-semibold">Active Trainer</label>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-lg border border-default text-textSecondary text-sm font-semibold hover:border-strong transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 py-2.5 rounded-lg bg-volt text-bgPrimary text-sm font-bold disabled:opacity-50 hover:bg-volt/90 transition-all"
            >
              {isPending ? 'Saving…' : trainer ? 'Update Trainer' : 'Create Trainer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Trainer Detail Drawer ──────────────────────────────────────────────────────

interface TrainerDetailDrawerProps {
  trainerId: string;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

type DrawerTab = 'members' | 'sessions';

const TrainerDetailDrawer: React.FC<TrainerDetailDrawerProps> = ({ trainerId, onClose, triggerRef }) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('members');
  const { data: trainer, isLoading, isError } = useTrainerDetail(trainerId);
  const removeAssignment = useRemoveAssignment(trainerId);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    drawerRef.current?.focus();
    return () => { triggerRef.current?.focus(); };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Trainer details">
      {/* Backdrop */}
      <div className="flex-1 bg-bgPrimary/70 backdrop-blur-sm" onClick={onClose} />
      {/* Drawer */}
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="w-full max-w-md bg-bgSecondary border-l border-default flex flex-col h-full outline-none overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-subtle">
          <h2 className="text-lg font-bold text-textPrimary">Trainer Profile</h2>
          <button
            onClick={onClose}
            aria-label="Close trainer details"
            title="Close trainer details"
            className="p-1.5 rounded-lg border border-default bg-bgElevated text-textSecondary hover:text-textPrimary transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isLoading && (
          <div className="flex-1 flex items-center justify-center" aria-live="polite" aria-label="Loading trainer details">
            <div className="animate-pulse text-textSecondary text-sm">Loading trainer details…</div>
          </div>
        )}

        {isError && (
          <div className="p-6">
            <div className="flex items-center gap-2 p-4 bg-danger/10 border border-danger/20 rounded-lg text-sm text-textPrimary" role="alert">
              <AlertCircle className="h-5 w-5 text-danger shrink-0" />
              Failed to load trainer details.
            </div>
          </div>
        )}

        {trainer && (
          <>
            {/* Profile section */}
            <div className="px-6 py-6 border-b border-subtle">
              <div className="flex flex-col items-center text-center mb-4">
                <div className={`h-20 w-20 rounded-full border-2 flex items-center justify-center font-bold text-2xl font-mono mb-3 ${getAvatarClass(trainer.first_name)}`}>
                  {getInitials(trainer.first_name, trainer.last_name)}
                </div>
                <h3 className="text-xl font-bold text-textPrimary">{trainer.first_name} {trainer.last_name}</h3>
                <p className="text-sm text-textSecondary mt-0.5">{trainer.email}</p>
                <p className="text-xs text-textMuted font-mono mt-0.5">{trainer.phone}</p>
                <span className={`mt-2 inline-block px-2 py-0.5 rounded text-xs font-bold font-mono ${
                  trainer.is_active ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
                }`}>
                  {trainer.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>

              {trainer.bio && (
                <p className="text-sm text-textSecondary leading-relaxed mb-4 text-center italic">"{trainer.bio}"</p>
              )}

              {trainer.specializations?.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs font-semibold text-textSecondary mb-2">Specializations</p>
                  <div className="flex flex-wrap gap-1.5">
                    {trainer.specializations.map((s) => (
                      <span key={s} className="inline-block bg-volt/10 text-volt border border-volt/20 px-2 py-0.5 rounded text-xs font-semibold">{s}</span>
                    ))}
                  </div>
                </div>
              )}

              {trainer.certifications?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-textSecondary mb-2">Certifications</p>
                  <div className="flex flex-wrap gap-1.5">
                    {trainer.certifications.map((c) => (
                      <span key={c} className="inline-flex items-center gap-1 bg-electricCyan/10 text-electricCyan border border-electricCyan/20 px-2 py-0.5 rounded text-xs font-semibold">
                        <Award className="h-2.5 w-2.5" />
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Inner tabs */}
            <div className="flex gap-1 px-6 pt-4 pb-2">
              <button
                onClick={() => setActiveTab('members')}
                role="tab"
                aria-selected={activeTab === 'members'}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'members' ? 'bg-volt text-bgPrimary' : 'bg-bgElevated text-textSecondary hover:text-textPrimary'
                }`}
              >
                Assigned Members
              </button>
              <button
                onClick={() => setActiveTab('sessions')}
                role="tab"
                aria-selected={activeTab === 'sessions'}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === 'sessions' ? 'bg-volt text-bgPrimary' : 'bg-bgElevated text-textSecondary hover:text-textPrimary'
                }`}
              >
                Session History
              </button>
            </div>

            <div className="flex-1 px-6 pb-6">
              {activeTab === 'members' && (
                <div className="space-y-2 mt-2">
                  {(trainer.assigned_members ?? []).length === 0 && (
                    <p className="text-textSecondary text-sm text-center py-6">No members assigned yet.</p>
                  )}
                  {(trainer.assigned_members ?? []).map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-3 bg-bgElevated/50 border border-default rounded-lg">
                      <div>
                        <div className="text-sm font-semibold text-textPrimary">{m.name}</div>
                        <div className="text-xs text-textSecondary font-mono">Since {m.assigned_date}</div>
                      </div>
                      <button
                        onClick={() => removeAssignment.mutate(m.id)}
                        disabled={removeAssignment.isPending}
                        aria-label={`Remove ${m.name} from trainer`}
                        title={`Remove ${m.name} from trainer`}
                        className="p-1.5 rounded-lg bg-danger/10 text-danger hover:bg-danger hover:text-white transition-all"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {activeTab === 'sessions' && (
                <div className="space-y-2 mt-2">
                  {(trainer.session_history ?? []).length === 0 && (
                    <p className="text-textSecondary text-sm text-center py-6">No session history available.</p>
                  )}
                  {(trainer.session_history ?? []).map((s) => (
                    <div key={s.id} className="p-3 bg-bgElevated/50 border border-default rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <Calendar className="h-3.5 w-3.5 text-volt shrink-0" />
                        <span className="text-xs font-mono text-textSecondary">{s.date}</span>
                        <span className="text-xs text-textPrimary font-semibold">{s.member_name}</span>
                      </div>
                      <p className="text-xs text-textSecondary leading-relaxed">{s.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function TrainersPage() {
  const router = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [currentLocale, setCurrentLocale] = useState<SupportedLocale>('en');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState<Trainer | null>(null);
  const [detailTrainerId, setDetailTrainerId] = useState<string | null>(null);
  const addBtnRef = useRef<HTMLButtonElement>(null);
  const viewBtnRef = useRef<HTMLButtonElement | null>(null);

  const { data, isLoading, isError } = useTrainers();
  const deleteMutation = useDeleteTrainer();
  const trainers = data ?? [];

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('pulsefit_access_token');
      if (!token) router.push('/login');
      else setIsAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    setCurrentLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  const isUrduRtl = isRTL(currentLocale);

  const handleDelete = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to deactivate/delete ${name}?`)) {
      deleteMutation.mutate(id);
    }
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-bgPrimary flex items-center justify-center text-textSecondary font-mono text-sm">
        Authenticating Secure Session...
      </div>
    );
  }

  const totalAssigned = trainers.reduce((sum, t) => sum + (t.member_count ?? 0), 0);

  return (
    <div className={`min-h-screen bg-bgPrimary text-textPrimary flex selection:bg-volt selection:text-bgPrimary ${isUrduRtl ? 'flex-row-reverse' : 'flex-row'}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-volt text-bgPrimary px-4 py-2 rounded-lg text-sm font-bold z-50"
        style={{ outline: '2px solid #CCFF00', outlineOffset: '2px' }}
      >
        Skip to main content
      </a>

      <Sidebar />

      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto" dir={isUrduRtl ? 'rtl' : 'ltr'}>
        <header className="border-b border-subtle bg-bgSecondary/60 backdrop-blur-md px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserCheck className="h-6 w-6 text-volt" />
            <h1 className="text-xl font-bold text-textPrimary">Trainers</h1>
          </div>
          <button
            ref={addBtnRef}
            onClick={() => { setEditingTrainer(null); setShowFormModal(true); }}
            aria-label="Add new trainer"
            className="flex items-center gap-2 bg-volt text-bgPrimary font-bold px-4 py-2 rounded-lg text-sm hover:bg-volt/90 transition-all shadow-[0_0_12px_rgba(204,255,0,0.2)]"
          >
            <Plus className="h-4 w-4" />
            Add Trainer
          </button>
        </header>

        <main id="main-content" className="p-6 max-w-7xl w-full mx-auto">
          {/* Stats row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
            <div className="bg-bgSecondary/60 border border-default rounded-xl p-4 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-volt/10 text-volt">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="text-2xl font-black font-mono text-textPrimary" aria-live="polite">{isLoading ? '—' : trainers.length}</div>
                <div className="text-xs text-textSecondary">Total Trainers</div>
              </div>
            </div>
            <div className="bg-bgSecondary/60 border border-default rounded-xl p-4 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-electricCyan/10 text-electricCyan">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <div className="text-2xl font-black font-mono text-textPrimary" aria-live="polite">{isLoading ? '—' : totalAssigned}</div>
                <div className="text-xs text-textSecondary">Active Members Assigned</div>
              </div>
            </div>
          </div>

          {/* Error */}
          {isError && (
            <div className="flex items-center gap-3 p-4 bg-danger/10 border border-danger/20 rounded-lg text-sm text-textPrimary mb-6" role="alert">
              <AlertCircle className="h-5 w-5 text-danger shrink-0" />
              Failed to load trainers. Please try again.
            </div>
          )}

          {/* Loading */}
          {isLoading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-live="polite" aria-label="Loading trainers">
              {[1, 2, 3, 4, 5, 6].map((i) => <TrainerCardSkeleton key={i} />)}
            </div>
          )}

          {/* Empty */}
          {!isLoading && !isError && trainers.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="h-16 w-16 rounded-full bg-bgElevated border border-default flex items-center justify-center mb-4">
                <UserCheck className="h-8 w-8 text-textMuted" />
              </div>
              <h3 className="text-textPrimary font-bold text-base mb-1">No trainers yet</h3>
              <p className="text-textSecondary text-sm mb-4">Get started by adding your first trainer.</p>
              <button
                onClick={() => { setEditingTrainer(null); setShowFormModal(true); }}
                className="bg-volt text-bgPrimary font-bold px-4 py-2 rounded-lg text-sm hover:bg-volt/90 transition-all"
              >
                Add First Trainer
              </button>
            </div>
          )}

          {/* Trainer Cards Grid */}
          {!isLoading && trainers.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {trainers.map((trainer) => (
                <div
                  key={trainer.id}
                  className={`bg-bgSecondary/60 border rounded-xl p-5 flex flex-col transition-all duration-200 hover:border-volt/30 ${
                    trainer.is_active ? 'border-default' : 'border-default opacity-60'
                  }`}
                >
                  {/* Avatar + Name */}
                  <div className="flex flex-col items-center text-center mb-4">
                    <div className={`h-16 w-16 rounded-full border-2 flex items-center justify-center font-bold text-xl font-mono mb-3 ${getAvatarClass(trainer.first_name)}`}>
                      {getInitials(trainer.first_name, trainer.last_name)}
                    </div>
                    <h3 className="text-base font-bold text-textPrimary">{trainer.first_name} {trainer.last_name}</h3>
                    <p className="text-xs text-textSecondary mt-0.5 font-mono">{trainer.email}</p>
                  </div>

                  {/* Specializations */}
                  {trainer.specializations?.length > 0 && (
                    <div className="flex flex-wrap gap-1 justify-center mb-3">
                      {trainer.specializations.slice(0, 3).map((s) => (
                        <span key={s} className="bg-volt/10 text-volt border border-volt/20 px-2 py-0.5 rounded text-[10px] font-semibold uppercase font-mono">{s}</span>
                      ))}
                      {trainer.specializations.length > 3 && (
                        <span className="bg-bgElevated text-textSecondary border border-default px-2 py-0.5 rounded text-[10px] font-mono">+{trainer.specializations.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Member count */}
                  <div className="flex items-center justify-center gap-1.5 text-xs text-textSecondary mb-3">
                    <Users className="h-3.5 w-3.5" />
                    <span>{trainer.member_count ?? 0} Members Assigned</span>
                  </div>

                  {/* Bio preview */}
                  {trainer.bio && (
                    <p className="text-xs text-textSecondary leading-relaxed line-clamp-2 mb-4 text-center italic">
                      {trainer.bio}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 mt-auto">
                    <button
                      ref={(el) => { if (el) viewBtnRef.current = el; }}
                      onClick={() => setDetailTrainerId(trainer.id)}
                      aria-label={`View details for ${trainer.first_name} ${trainer.last_name}`}
                      title={`View details for ${trainer.first_name} ${trainer.last_name}`}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-bgElevated border border-default text-textSecondary text-xs font-semibold hover:border-volt/30 hover:text-volt transition-all"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                      View
                    </button>
                    <button
                      onClick={() => { setEditingTrainer(trainer); setShowFormModal(true); }}
                      aria-label={`Edit ${trainer.first_name} ${trainer.last_name}`}
                      title={`Edit ${trainer.first_name} ${trainer.last_name}`}
                      className="p-2 rounded-lg bg-volt/10 text-volt border border-volt/20 hover:bg-volt hover:text-bgPrimary transition-all"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(trainer.id, `${trainer.first_name} ${trainer.last_name}`)}
                      aria-label={`Deactivate ${trainer.first_name} ${trainer.last_name}`}
                      title={`Deactivate ${trainer.first_name} ${trainer.last_name}`}
                      className="p-2 rounded-lg bg-danger/10 text-danger border border-danger/20 hover:bg-danger hover:text-white transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Create/Edit Modal */}
      {showFormModal && (
        <TrainerFormModal
          trainer={editingTrainer}
          onClose={() => setShowFormModal(false)}
          triggerRef={addBtnRef}
        />
      )}

      {/* Detail Drawer */}
      {detailTrainerId && (
        <TrainerDetailDrawer
          trainerId={detailTrainerId}
          onClose={() => setDetailTrainerId(null)}
          triggerRef={viewBtnRef}
        />
      )}
    </div>
  );
}

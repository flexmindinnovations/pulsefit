import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { 
  Users, 
  UserPlus, 
  Search, 
  Trash2, 
  Edit3, 
  AlertTriangle, 
  X, 
  Check, 
  Globe
} from 'lucide-react';
import { 
  useMembers, 
  useCreateMember, 
  useUpdateMember, 
  useDeleteMember 
} from '@pulsefit/api-client';
import { i18n, SupportedLocale, LOCALE_LABELS, isRTL } from '@pulsefit/i18n';

import Sidebar from '@/components/Sidebar';

export default function MembersHub() {
  const router = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [langFilter, setLangFilter] = useState<'all' | SupportedLocale>('all');
  const [currentLocale, setCurrentLocale] = useState<SupportedLocale>('en');

  // Add/Edit Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingMember, setEditingMember] = useState<any>(null);

  // Form Fields state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [prefLang, setPrefLang] = useState<SupportedLocale>('en');
  const [healthNotes, setHealthNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState('');

  // ── Authentication Route Guard ──
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('pulsefit_access_token');
      if (!token) {
        router.push('/login');
      } else {
        setIsAuthChecking(false);
      }
    }
  }, []);

  // ── Live API Hooks ──
  const { data: membersList, refetch } = useMembers();
  const createMemberMutation = useCreateMember();
  const updateMemberMutation = useUpdateMember(editingMember?.id);
  const deleteMemberMutation = useDeleteMember();

  useEffect(() => {
    setCurrentLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  const isUrduRtl = isRTL(currentLocale);

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setPrefLang('en');
    setHealthNotes('');
    setIsActive(true);
    setFormError('');
  };

  const handleOpenEdit = (member: any) => {
    setEditingMember(member);
    setFirstName(member.first_name);
    setLastName(member.last_name);
    setEmail(member.email ?? '');
    setPhone(member.phone);
    setPrefLang(member.preferred_language ?? 'en');
    setHealthNotes(member.health_notes ?? '');
    setIsActive(member.is_active);
    setFormError('');
    setShowEditModal(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!firstName || !lastName || !phone) {
      setFormError('First Name, Last Name, and Phone are required.');
      return;
    }

    createMemberMutation.mutate(
      {
        first_name: firstName,
        last_name: lastName,
        email: email || null,
        phone,
        preferred_language: prefLang,
        health_notes: healthNotes || null,
        is_active: isActive
      },
      {
        onSuccess: () => {
          setShowAddModal(false);
          resetForm();
          refetch();
        },
        onError: (err: any) => {
          setFormError(err.response?.data?.detail ?? 'Failed to create member.');
        }
      }
    );
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!firstName || !lastName || !phone) {
      setFormError('First Name, Last Name, and Phone are required.');
      return;
    }

    updateMemberMutation.mutate(
      {
        first_name: firstName,
        last_name: lastName,
        email: email || null,
        phone,
        preferred_language: prefLang,
        health_notes: healthNotes || null,
        is_active: isActive
      },
      {
        onSuccess: () => {
          setShowEditModal(false);
          setEditingMember(null);
          resetForm();
          refetch();
        },
        onError: (err: any) => {
          setFormError(err.response?.data?.detail ?? 'Failed to update member.');
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this member entry?')) {
      deleteMemberMutation.mutate(id, {
        onSuccess: () => refetch()
      });
    }
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-bgPrimary flex items-center justify-center text-textSecondary font-mono text-sm">
        Authenticating Secure Session...
      </div>
    );
  }

  const members = membersList ?? [];

  // Filter operations
  const filteredMembers = members.filter((m: any) => {
    const matchesSearch = `${m.first_name} ${m.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) || m.phone.includes(searchQuery);
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'active' && m.is_active) || (statusFilter === 'expired' && !m.is_active);
    const matchesLang = langFilter === 'all' || m.preferred_language === langFilter;
    return matchesSearch && matchesStatus && matchesLang;
  });

  return (
    <div 
      className={`min-h-screen bg-bgPrimary text-textPrimary flex selection:bg-volt selection:text-bgPrimary ${
        isUrduRtl ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <Sidebar />

      {/* ── MAIN WORKSPACE ── */}
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto">
        
        <header className="border-b border-subtle bg-bgSecondary/60 backdrop-blur-md px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Users className="h-6 w-6 text-volt" />
            <h1 className="text-xl font-bold text-textPrimary">Member Operations Hub</h1>
          </div>
          
          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="bg-volt hover:bg-volt/95 text-bgPrimary font-bold py-2 px-4 rounded-lg text-sm transition-all duration-300 shadow-[0_0_12px_rgba(204,255,0,0.2)] flex items-center gap-2"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add Member Entry</span>
          </button>
        </header>

        <main className="p-8 max-w-7xl w-full mx-auto space-y-6">
          
          {/* ── FILTERS & SEARCH ROW ── */}
          <div className={`p-5 bg-bgSecondary/40 border border-default rounded-lg flex flex-col md:flex-row gap-4 items-center justify-between ${
            isUrduRtl ? 'md:flex-row-reverse' : ''
          }`}>
            
            {/* Search Input */}
            <div className="relative w-full md:max-w-xs">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-textSecondary" />
              <input
                type="text"
                placeholder="Search member name or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-bgPrimary border border-default pl-10 pr-4 py-2 rounded-lg text-sm text-textPrimary focus:outline-none focus:border-volt/50 transition-all duration-200"
              />
            </div>

            {/* Selection filters */}
            <div className={`flex flex-wrap gap-4 w-full md:w-auto ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
              
              <div className="flex items-center gap-2">
                <span className="text-xs text-textSecondary font-semibold">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e: any) => setStatusFilter(e.target.value)}
                  className="bg-bgPrimary border border-default rounded-lg px-3 py-1.5 text-xs text-textPrimary focus:outline-none"
                >
                  <option value="all">All Members</option>
                  <option value="active">Active Members</option>
                  <option value="expired">Expired Members</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-textSecondary font-semibold">Language:</span>
                <select
                  value={langFilter}
                  onChange={(e: any) => setLangFilter(e.target.value)}
                  className="bg-bgPrimary border border-default rounded-lg px-3 py-1.5 text-xs text-textPrimary focus:outline-none"
                >
                  <option value="all">All Languages</option>
                  {Object.entries(LOCALE_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </div>

            </div>

          </div>

          {/* ── MEMBERS GRID TABLE ── */}
          <div className="bg-bgSecondary/20 border border-default rounded-lg overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className={`min-w-full divide-y divide-subtle ${isUrduRtl ? 'text-right' : 'text-left'}`}>
                <thead className="bg-bgSecondary/60">
                  <tr className={isUrduRtl ? 'flex-row-reverse' : ''}>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-textSecondary">Member</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-textSecondary">Contact Details</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-textSecondary">Preferred Dialect</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-textSecondary">Precautions & Health</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-textSecondary">Plan Status</th>
                    <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-textSecondary">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle bg-transparent">
                  {filteredMembers.map((m: any) => (
                    <tr key={m.id} className="hover:bg-bgElevated/20 transition-all duration-150">
                      
                      {/* Member profile */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className={`flex items-center gap-3 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                          <div className="h-10 w-10 rounded-full bg-volt/10 text-volt font-bold flex items-center justify-center uppercase font-mono text-base border border-volt/20">
                            {m.first_name[0]}{m.last_name[0]}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-textPrimary">{m.first_name} {m.last_name}</div>
                            <div className="text-[10px] font-mono text-textMuted uppercase">ID: {m.id.substring(0, 8)}</div>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-textSecondary font-mono">
                        <div>{m.email || 'No email registered'}</div>
                        <div className="text-xs text-textMuted mt-1">{m.phone}</div>
                      </td>

                      {/* Dialect */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 bg-bgElevated border border-default px-2.5 py-1 rounded text-xs font-bold text-volt uppercase font-mono">
                          <Globe className="h-3 w-3" />
                          <span>{LOCALE_LABELS[m.preferred_language as SupportedLocale] ?? m.preferred_language}</span>
                        </span>
                      </td>

                      {/* Spinal health precaution */}
                      <td className="px-6 py-4 max-w-xs">
                        {m.health_notes ? (
                          <div className="text-xs text-warning bg-warning/5 border border-warning/15 p-2 rounded-lg flex items-start gap-2">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-warning mt-0.5" />
                            <span className="leading-relaxed">{m.health_notes}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-textMuted italic">No clinical limits assigned</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          m.is_active 
                            ? 'bg-success/10 text-success border border-success/20' 
                            : 'bg-danger/10 text-danger border border-danger/20'
                        }`}>
                          <Check className="h-3.5 w-3.5" />
                          <span>{m.is_active ? 'Active' : 'Expired'}</span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-textSecondary">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => handleOpenEdit(m)}
                            className="p-1.5 bg-volt/10 text-volt hover:bg-volt hover:text-bgPrimary rounded-lg transition-all duration-200"
                            title="Edit profile parameters"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(m.id)}
                            className="p-1.5 bg-danger/10 text-danger hover:bg-danger hover:text-white rounded-lg transition-all duration-200"
                            title="Delete entry permanently"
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

            {filteredMembers.length === 0 && (
              <div className="p-12 text-center text-textSecondary bg-bgSecondary/10 flex flex-col items-center justify-center gap-3">
                <Users className="h-8 w-8 text-textMuted" />
                <span className="text-sm">No member logs found. Fill a new card to start!</span>
              </div>
            )}
          </div>

        </main>
      </div>

      {/* ── ADD MEMBER ENTRY MODAL ── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bgPrimary/80 backdrop-blur-sm">
          <div className="bg-bgSecondary border border-default rounded-xl max-w-lg w-full p-6 shadow-2xl relative overflow-hidden">
            <button 
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 right-4 text-textSecondary hover:text-textPrimary p-1 rounded-lg border border-default bg-bgElevated"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-lg font-bold text-textPrimary mb-2 flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-volt" />
              <span>Create New Member profile</span>
            </h3>
            <p className="text-xs text-textSecondary mb-6">Enter details. Zod validation will process parameters prior to database sync.</p>

            <form onSubmit={handleCreate} className="space-y-4">
              
              {formError && (
                <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-xs text-textPrimary flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-danger shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">First Name *</label>
                  <input 
                    type="text" 
                    value={firstName} 
                    onChange={(e) => setFirstName(e.target.value)} 
                    placeholder="e.g. Mohammed"
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Last Name *</label>
                  <input 
                    type="text" 
                    value={lastName} 
                    onChange={(e) => setLastName(e.target.value)} 
                    placeholder="e.g. Imran"
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Email Address</label>
                <input 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  placeholder="name@gmail.com"
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Phone Number *</label>
                  <input 
                    type="text" 
                    value={phone} 
                    onChange={(e) => setPhone(e.target.value)} 
                    placeholder="+919876543210"
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Preferred Dialect *</label>
                  <select
                    value={prefLang}
                    onChange={(e: any) => setPrefLang(e.target.value)}
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none focus:border-volt/50"
                  >
                    {Object.entries(LOCALE_LABELS).map(([code, label]) => (
                      <option key={code} value={code}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Health Precautions & Spine Alerts</label>
                <textarea 
                  value={healthNotes} 
                  onChange={(e) => setHealthNotes(e.target.value)} 
                  placeholder="e.g. L4-L5 herniation, high blood pressure (Keep details descriptive to notify trainers)"
                  rows={2}
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center gap-2 py-2">
                <input 
                  type="checkbox" 
                  id="isActive" 
                  checked={isActive} 
                  onChange={(e) => setIsActive(e.target.checked)} 
                  className="accent-volt"
                />
                <label htmlFor="isActive" className="text-xs font-semibold text-textPrimary cursor-pointer select-none">
                  Membership active (Seeded default: YES)
                </label>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={createMemberMutation.isPending}
                  className="w-full bg-volt text-bgPrimary font-bold py-2.5 px-4 rounded-lg text-sm tracking-wide transition-all duration-300"
                >
                  {createMemberMutation.isPending ? 'Syncing to database...' : 'Create & Sync Profile'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ── EDIT MEMBER ENTRY MODAL ── */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bgPrimary/80 backdrop-blur-sm">
          <div className="bg-bgSecondary border border-default rounded-xl max-w-lg w-full p-6 shadow-2xl relative overflow-hidden">
            <button 
              onClick={() => {
                setShowEditModal(false);
                setEditingMember(null);
              }}
              className="absolute top-4 right-4 text-textSecondary hover:text-textPrimary p-1 rounded-lg border border-default bg-bgElevated"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-lg font-bold text-textPrimary mb-2 flex items-center gap-2">
              <Edit3 className="h-5 w-5 text-volt" />
              <span>Modify Member Profile parameters</span>
            </h3>
            <p className="text-xs text-textSecondary mb-6">Updating parameters for {editingMember?.first_name} {editingMember?.last_name}.</p>

            <form onSubmit={handleUpdate} className="space-y-4">
              
              {formError && (
                <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-xs text-textPrimary flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-danger shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">First Name *</label>
                  <input 
                    type="text" 
                    value={firstName} 
                    onChange={(e) => setFirstName(e.target.value)} 
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Last Name *</label>
                  <input 
                    type="text" 
                    value={lastName} 
                    onChange={(e) => setLastName(e.target.value)} 
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Email Address</label>
                <input 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Phone Number *</label>
                  <input 
                    type="text" 
                    value={phone} 
                    onChange={(e) => setPhone(e.target.value)} 
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5">Preferred Dialect *</label>
                  <select
                    value={prefLang}
                    onChange={(e: any) => setPrefLang(e.target.value)}
                    className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none focus:border-volt/50"
                  >
                    {Object.entries(LOCALE_LABELS).map(([code, label]) => (
                      <option key={code} value={code}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-textSecondary mb-1.5">Health Precautions & Spine Alerts</label>
                <textarea 
                  value={healthNotes} 
                  onChange={(e) => setHealthNotes(e.target.value)} 
                  rows={2}
                  className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center gap-2 py-2">
                <input 
                  type="checkbox" 
                  id="isActiveEdit" 
                  checked={isActive} 
                  onChange={(e) => setIsActive(e.target.checked)} 
                  className="accent-volt"
                />
                <label htmlFor="isActiveEdit" className="text-xs font-semibold text-textPrimary cursor-pointer select-none">
                  Membership active status
                </label>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={updateMemberMutation.isPending}
                  className="w-full bg-volt text-bgPrimary font-bold py-2.5 px-4 rounded-lg text-sm tracking-wide transition-all duration-300"
                >
                  {updateMemberMutation.isPending ? 'Syncing updates...' : 'Save & Sync Updates'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

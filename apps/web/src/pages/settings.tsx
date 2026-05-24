import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { 
  Settings, 
  CreditCard, 
  Check, 
  Info,
  Clock,
  Building,
  Globe,
  Lock,
  Plus,
  Trash2,
  Edit,
  Save,
  AlertTriangle,
  X,
  ChevronDown,
  ChevronUp,
  HelpCircle
} from 'lucide-react';
import { 
  useGymSettings, 
  useUpdateGymSettings, 
  useSubscriptionPlans, 
  useCreateSubscriptionPlan, 
  useUpdateSubscriptionPlan, 
  useDeleteSubscriptionPlan 
} from '@pulsefit/api-client';
import { formatCurrency } from '@pulsefit/utils';
import { i18n, SupportedLocale, isRTL } from '@pulsefit/i18n';

import Sidebar from '@/components/Sidebar';
import { 
  TIMEZONE_OPTIONS, 
  CURRENCY_OPTIONS, 
  QR_REFRESH_OPTIONS, 
  SESSION_TIMEOUT_OPTIONS, 
  DAYS_OF_WEEK 
} from '@/constants/appConstants';

type TabType = 'profile' | 'plans' | 'hours' | 'security';

export default function GymSettings() {
  const router = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [currentLocale, setCurrentLocale] = useState<SupportedLocale>('en');
  const [activeTab, setActiveTab] = useState<TabType>('profile');

  // Accordion state for Gym Profile sub-sections
  const [openSections, setOpenSections] = useState({
    identity: true,
    billing: false,
    integration: false,
  });

  // Modal / Plan Editor States
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    description: '',
    duration_days: 30,
    price: 999,
    currency: 'INR',
    featuresText: '',
    max_sessions_per_week: '',
    is_active: true,
    sort_order: 0,
  });

  // Direct State mirroring for Gym Details form
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    logo_url: '',
    gstin: '',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    razorpay_key_id: '',
    whatsapp_phone_number_id: '',
  });

  // Operating Hours State
  const [hoursForm, setHoursForm] = useState<Record<string, { is_open: boolean, open_time: string, close_time: string }>>({});

  // Security settings state
  const [qrTtl, setQrTtl] = useState(15);
  const [sessionTimeout, setSessionTimeout] = useState(60);

  // Status notifications
  const [submitStatus, setSubmitStatus] = useState<{ type: 'idle' | 'saving' | 'success' | 'error'; message?: string }>({ type: 'idle' });

  // Tooltip hover states
  const [hoveredTooltip, setHoveredTooltip] = useState<string | null>(null);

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
  const { data: gymData, isLoading: isGymLoading, refetch: refetchGym } = useGymSettings();
  const { data: plansList, isLoading: isPlansLoading, refetch: refetchPlans } = useSubscriptionPlans();

  const updateSettingsMutation = useUpdateGymSettings();
  const createPlanMutation = useCreateSubscriptionPlan();
  const updatePlanMutation = useUpdateSubscriptionPlan(editingPlan?.id ?? '');
  const deletePlanMutation = useDeleteSubscriptionPlan();

  useEffect(() => {
    setCurrentLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  // Load and mirror gym settings into state when available
  useEffect(() => {
    if (gymData) {
      const jsonSettings = gymData.settings || {};
      
      setProfileForm({
        name: gymData.name || '',
        email: gymData.email || '',
        phone: gymData.phone || '',
        address: gymData.address || '',
        logo_url: gymData.logo_url || '',
        gstin: jsonSettings.gstin || '',
        timezone: jsonSettings.timezone || 'Asia/Kolkata',
        currency: jsonSettings.currency || 'INR',
        razorpay_key_id: jsonSettings.razorpay_key_id || '',
        whatsapp_phone_number_id: jsonSettings.whatsapp_phone_number_id || '',
      });

      // Default operating hours if empty
      const defaultHours = DAYS_OF_WEEK.reduce((acc, day) => {
        acc[day] = {
          is_open: day !== 'sunday',
          open_time: '06:00',
          close_time: '22:00',
        };
        return acc;
      }, {} as any);

      setHoursForm(jsonSettings.operating_hours || defaultHours);
      setQrTtl(jsonSettings.qr_refresh_interval || 15);
      setSessionTimeout(jsonSettings.session_timeout_minutes || 60);
    }
  }, [gymData]);

  const isUrduRtl = isRTL(currentLocale);

  const toggleSection = (section: 'identity' | 'billing' | 'integration') => {
    setOpenSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // ── Form Submissions ──
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitStatus({ type: 'saving' });
    try {
      await updateSettingsMutation.mutateAsync({
        name: profileForm.name,
        email: profileForm.email,
        phone: profileForm.phone,
        address: profileForm.address,
        logo_url: profileForm.logo_url,
        gstin: profileForm.gstin,
        timezone: profileForm.timezone,
        currency: profileForm.currency,
        razorpay_key_id: profileForm.razorpay_key_id,
        whatsapp_phone_number_id: profileForm.whatsapp_phone_number_id,
      });
      setSubmitStatus({ type: 'success', message: 'Gym identity profile parameters saved & synced live!' });
      refetchGym();
      setTimeout(() => setSubmitStatus({ type: 'idle' }), 3000);
    } catch (err: any) {
      setSubmitStatus({ type: 'error', message: err.response?.data?.detail || 'Failed to update gym profile.' });
    }
  };

  const handleSaveHours = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitStatus({ type: 'saving' });
    try {
      await updateSettingsMutation.mutateAsync({
        operating_hours: hoursForm,
      });
      setSubmitStatus({ type: 'success', message: 'Operating scheduler hours successfully updated.' });
      refetchGym();
      setTimeout(() => setSubmitStatus({ type: 'idle' }), 3000);
    } catch (err: any) {
      setSubmitStatus({ type: 'error', message: 'Failed to update operating hours.' });
    }
  };

  const handleSaveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitStatus({ type: 'saving' });
    try {
      await updateSettingsMutation.mutateAsync({
        qr_refresh_interval: qrTtl,
        session_timeout_minutes: sessionTimeout,
      });
      setSubmitStatus({ type: 'success', message: 'Rolling biometrics parameters & session thresholds updated.' });
      refetchGym();
      setTimeout(() => setSubmitStatus({ type: 'idle' }), 3000);
    } catch (err: any) {
      setSubmitStatus({ type: 'error', message: 'Failed to update security parameters.' });
    }
  };

  // ── Plan CRUD triggers ──
  const openAddPlanModal = () => {
    setEditingPlan(null);
    setPlanForm({
      name: '',
      description: '',
      duration_days: 30,
      price: 999,
      currency: profileForm.currency || 'INR',
      featuresText: 'All Gym Equipments\nLocker Access',
      max_sessions_per_week: '',
      is_active: true,
      sort_order: (plansList?.length || 0) + 1,
    });
    setIsPlanModalOpen(true);
  };

  const openEditPlanModal = (plan: any) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      description: plan.description || '',
      duration_days: plan.duration_days,
      price: plan.price,
      currency: plan.currency,
      featuresText: (plan.features || []).join('\n'),
      max_sessions_per_week: plan.max_sessions_per_week?.toString() || '',
      is_active: plan.is_active,
      sort_order: plan.sort_order || 0,
    });
    setIsPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: planForm.name,
      description: planForm.description || null,
      duration_days: Number(planForm.duration_days),
      price: Number(planForm.price),
      currency: planForm.currency,
      features: planForm.featuresText.split('\n').map(f => f.trim()).filter(f => f.length > 0),
      max_sessions_per_week: planForm.max_sessions_per_week ? Number(planForm.max_sessions_per_week) : null,
      is_active: planForm.is_active,
      sort_order: Number(planForm.sort_order),
    };

    try {
      if (editingPlan) {
        await updatePlanMutation.mutateAsync(payload);
      } else {
        await createPlanMutation.mutateAsync(payload);
      }
      setIsPlanModalOpen(false);
      refetchPlans();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to save subscription pricing tier.');
    }
  };

  const handleDeletePlan = async (id: string, name: string) => {
    if (confirm(`Are you absolutely sure you want to delete pricing plan "${name}"? This operation cannot be undone.`)) {
      try {
        await deletePlanMutation.mutateAsync(id);
        refetchPlans();
      } catch (err: any) {
        alert('Failed to delete plan.');
      }
    }
  };

  if (isAuthChecking || isGymLoading) {
    return (
      <div className="min-h-screen bg-bgPrimary flex items-center justify-center text-textSecondary font-mono text-sm">
        Authenticating Secure Session...
      </div>
    );
  }

  const plans = plansList ?? [];

  return (
    <div 
      className={`min-h-screen bg-bgPrimary text-textPrimary flex selection:bg-volt selection:text-bgPrimary ${
        isUrduRtl ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <Sidebar />

      {/* Skip to Main Content Link for Keyboard / Screen Reader Accessibility */}
      <a 
        href="#main-content" 
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:bg-volt focus:text-bgPrimary focus:px-4 focus:py-2.5 focus:rounded-lg focus:font-bold focus:outline-none focus:ring-2 focus:ring-volt"
      >
        Skip to main content
      </a>

      {/* ── MAIN WORKSPACE ── */}
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto" id="main-content">
        
        <header className="border-b border-subtle bg-bgSecondary/60 backdrop-blur-md px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Settings className="h-6 w-6 text-volt" aria-hidden="true" />
            <h1 className="text-xl font-bold text-textPrimary">Gym Configuration & SettingsHub</h1>
          </div>

          {/* Toast Notification Banner */}
          {submitStatus.type !== 'idle' && (
            <div 
              role="alert"
              aria-live="assertive"
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 border transition-all duration-300 ${
                submitStatus.type === 'saving' ? 'bg-bgElevated border-default text-textSecondary animate-pulse' :
                submitStatus.type === 'success' ? 'bg-success/10 border-success/30 text-success' :
                'bg-error/10 border-error/30 text-error'
              }`}
            >
              {submitStatus.type === 'saving' && <div className="h-2 w-2 rounded-full bg-textSecondary animate-ping" />}
              {submitStatus.type === 'success' && <Check className="h-3.5 w-3.5" />}
              {submitStatus.type === 'error' && <AlertTriangle className="h-3.5 w-3.5" />}
              <span>{submitStatus.message || 'Saving parameters...'}</span>
            </div>
          )}
        </header>

        {/* Dynamic Secondary Portal Tabs */}
        <div className="border-b border-subtle bg-bgSecondary/20 px-8 py-1.5 flex gap-1 items-center">
          <button
            onClick={() => setActiveTab('profile')}
            aria-selected={activeTab === 'profile'}
            role="tab"
            className={`px-4 py-2.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-volt focus-visible:outline-none ${
              activeTab === 'profile' 
                ? 'bg-bgElevated text-volt border border-default' 
                : 'text-textSecondary hover:bg-bgSecondary/40'
            }`}
          >
            <Building className="h-4 w-4" />
            <span>Gym Profile & Details</span>
          </button>

          <button
            onClick={() => setActiveTab('plans')}
            aria-selected={activeTab === 'plans'}
            role="tab"
            className={`px-4 py-2.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-volt focus-visible:outline-none ${
              activeTab === 'plans' 
                ? 'bg-bgElevated text-volt border border-default' 
                : 'text-textSecondary hover:bg-bgSecondary/40'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>Membership Plans ({plans.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('hours')}
            aria-selected={activeTab === 'hours'}
            role="tab"
            className={`px-4 py-2.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-volt focus-visible:outline-none ${
              activeTab === 'hours' 
                ? 'bg-bgElevated text-volt border border-default' 
                : 'text-textSecondary hover:bg-bgSecondary/40'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>Operating Hours</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            aria-selected={activeTab === 'security'}
            role="tab"
            className={`px-4 py-2.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-volt focus-visible:outline-none ${
              activeTab === 'security' 
                ? 'bg-bgElevated text-volt border border-default' 
                : 'text-textSecondary hover:bg-bgSecondary/40'
            }`}
          >
            <Lock className="h-4 w-4" />
            <span>Access & Security</span>
          </button>
        </div>

        <main className="p-8 max-w-6xl w-full mx-auto flex-1">
          
          {/* ── TAB 1: GYM DETAILS PROFILE (ACCORDION STYLE) ── */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center mb-2">
                <div>
                  <h2 className="text-lg font-bold text-textPrimary">Gym Profile Settings</h2>
                  <p className="text-xs text-textSecondary">Configure company credentials, tax details and localization parameters.</p>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                
                {/* IDENTITY SECTION */}
                <div className="border border-default rounded-xl overflow-hidden bg-bgSecondary/40">
                  <button
                    type="button"
                    onClick={() => toggleSection('identity')}
                    aria-expanded={openSections.identity}
                    className="w-full px-6 py-4 flex items-center justify-between text-left font-bold text-sm bg-bgSecondary/30 hover:bg-bgSecondary/60 focus:outline-none"
                  >
                    <div className="flex items-center gap-2">
                      <Building className="h-4 w-4 text-volt" />
                      <span>1. Gym Identity & Contact Details</span>
                    </div>
                    {openSections.identity ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>

                  {openSections.identity && (
                    <div className="p-6 border-t border-subtle grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-name">Gym Brand Name</label>
                        <input
                          id="gym-name"
                          type="text"
                          value={profileForm.name}
                          onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-medium"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-email">Contact Email</label>
                        <input
                          id="gym-email"
                          type="email"
                          value={profileForm.email}
                          onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-medium"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-phone">Contact Phone</label>
                        <input
                          id="gym-phone"
                          type="text"
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-medium"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-logo">Logo URL Address</label>
                        <input
                          id="gym-logo"
                          type="text"
                          value={profileForm.logo_url}
                          onChange={(e) => setProfileForm({ ...profileForm, logo_url: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-medium"
                          placeholder="https://example.com/logo.png"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-address">Physical Facility Address</label>
                        <textarea
                          id="gym-address"
                          rows={2}
                          value={profileForm.address}
                          onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-medium"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* BILLING & LOCALIZATION SECTION */}
                <div className="border border-default rounded-xl overflow-hidden bg-bgSecondary/40">
                  <button
                    type="button"
                    onClick={() => toggleSection('billing')}
                    aria-expanded={openSections.billing}
                    className="w-full px-6 py-4 flex items-center justify-between text-left font-bold text-sm bg-bgSecondary/30 hover:bg-bgSecondary/60 focus:outline-none"
                  >
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-volt" />
                      <span>2. Localization & GST Billing Constants</span>
                    </div>
                    {openSections.billing ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>

                  {openSections.billing && (
                    <div className="p-6 border-t border-subtle grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-gstin">15-Digit GSTIN Number</label>
                        <input
                          id="gym-gstin"
                          type="text"
                          value={profileForm.gstin}
                          onChange={(e) => setProfileForm({ ...profileForm, gstin: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-mono uppercase"
                          placeholder="27AAAAA1111A1Z1"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-timezone">Gym Operating Timezone</label>
                        <select
                          id="gym-timezone"
                          value={profileForm.timezone}
                          onChange={(e) => setProfileForm({ ...profileForm, timezone: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-medium"
                        >
                          {TIMEZONE_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="gym-currency">Default Currency</label>
                        <select
                          id="gym-currency"
                          value={profileForm.currency}
                          onChange={(e) => setProfileForm({ ...profileForm, currency: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-medium"
                        >
                          {CURRENCY_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* INTEGRATIONS & KEYS SECTION */}
                <div className="border border-default rounded-xl overflow-hidden bg-bgSecondary/40">
                  <button
                    type="button"
                    onClick={() => toggleSection('integration')}
                    aria-expanded={openSections.integration}
                    className="w-full px-6 py-4 flex items-center justify-between text-left font-bold text-sm bg-bgSecondary/30 hover:bg-bgSecondary/60 focus:outline-none"
                  >
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-volt" />
                      <span>3. SaaS Integration Gateway Credentials</span>
                    </div>
                    {openSections.integration ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>

                  {openSections.integration && (
                    <div className="p-6 border-t border-subtle grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <label className="block text-xs font-semibold text-textSecondary" htmlFor="gym-razorpay">Razorpay Gateway Key ID</label>
                          <div 
                            className="relative cursor-help"
                            onMouseEnter={() => setHoveredTooltip('razorpay')}
                            onMouseLeave={() => setHoveredTooltip(null)}
                          >
                            <HelpCircle className="h-3.5 w-3.5 text-textMuted hover:text-volt" />
                            {hoveredTooltip === 'razorpay' && (
                              <div className="absolute z-10 bottom-6 left-1/2 -translate-x-1/2 w-48 p-2 bg-bgElevated border border-default text-[10px] text-textSecondary rounded shadow-lg leading-relaxed">
                                Sandbox or live Razorpay key for simulated invoicing checkouts.
                              </div>
                            )}
                          </div>
                        </div>
                        <input
                          id="gym-razorpay"
                          type="password"
                          value={profileForm.razorpay_key_id}
                          onChange={(e) => setProfileForm({ ...profileForm, razorpay_key_id: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-mono"
                          placeholder="rzp_test_..."
                        />
                      </div>

                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <label className="block text-xs font-semibold text-textSecondary" htmlFor="gym-whatsapp">WhatsApp Phone ID</label>
                          <div 
                            className="relative cursor-help"
                            onMouseEnter={() => setHoveredTooltip('whatsapp')}
                            onMouseLeave={() => setHoveredTooltip(null)}
                          >
                            <HelpCircle className="h-3.5 w-3.5 text-textMuted hover:text-volt" />
                            {hoveredTooltip === 'whatsapp' && (
                              <div className="absolute z-10 bottom-6 left-1/2 -translate-x-1/2 w-48 p-2 bg-bgElevated border border-default text-[10px] text-textSecondary rounded shadow-lg leading-relaxed">
                                Used by background tasks to dispatch automation messaging.
                              </div>
                            )}
                          </div>
                        </div>
                        <input
                          id="gym-whatsapp"
                          type="text"
                          value={profileForm.whatsapp_phone_number_id}
                          onChange={(e) => setProfileForm({ ...profileForm, whatsapp_phone_number_id: e.target.value })}
                          className="w-full bg-bgPrimary border border-default focus:border-volt focus:ring-1 focus:ring-volt rounded-lg px-3 py-2 text-sm focus:outline-none font-mono"
                          placeholder="1092839..."
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="bg-volt hover:bg-volt/90 active:scale-98 text-bgPrimary font-bold py-2.5 px-6 rounded-lg text-xs tracking-wider uppercase transition-all duration-200 flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-volt"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save Brand Parameters</span>
                  </button>
                </div>

              </form>
            </div>
          )}

          {/* ── TAB 2: MEMBERSHIP PRICING PLANS CRUD ── */}
          {activeTab === 'plans' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-textPrimary">Subscription Pricing Models</h2>
                  <p className="text-xs text-textSecondary">Add, modify, and configure global subscription tiers for member checkouts.</p>
                </div>

                <button
                  onClick={openAddPlanModal}
                  className="bg-volt hover:bg-volt/95 active:scale-98 text-bgPrimary font-bold py-2.5 px-4 rounded-lg text-xs tracking-wide transition-all duration-300 flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-volt"
                  aria-label="Add Subscription Plan"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Pricing Plan</span>
                </button>
              </div>

              {isPlansLoading ? (
                <div className="text-xs text-textSecondary font-mono animate-pulse">Loading plans from central database...</div>
              ) : plans.length === 0 ? (
                <div className="border border-dashed border-default rounded-xl p-12 text-center text-xs text-textSecondary">
                  No active membership pricing models found. Click "Create Pricing Plan" to set up your first tier.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {plans.map((p: any) => (
                    <div 
                      key={p.id}
                      className="bg-bgSecondary/40 border border-default rounded-xl p-5 hover:border-volt/30 transition-all duration-300 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4.5 w-4.5 text-volt" />
                            <h4 className="font-bold text-textPrimary text-base leading-tight">{p.name}</h4>
                          </div>
                          {!p.is_active && (
                            <span className="text-[9px] bg-error/10 border border-error/20 px-2 py-0.5 rounded text-error uppercase font-mono tracking-wider">
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-textSecondary leading-normal mb-4 min-h-[40px]">
                          {p.description || 'No description available.'}
                        </p>

                        <ul className="space-y-1.5 mb-6" aria-label={`Features of ${p.name}`}>
                          {(p.features ?? []).map((f: string, i: number) => (
                            <li key={i} className="flex items-center gap-2 text-xs text-textSecondary">
                              <Check className="h-3.5 w-3.5 text-volt shrink-0" aria-hidden="true" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-4 border-t border-subtle">
                        <div className="flex items-end justify-between mb-4">
                          <div>
                            <span className="text-[10px] text-textMuted uppercase tracking-wider block font-mono">Price Rate</span>
                            <h3 className="text-2xl font-black text-volt font-mono mt-0.5">{formatCurrency(p.price, p.currency)}</h3>
                          </div>
                          <span className="text-xs bg-bgElevated border border-default px-2.5 py-1 rounded text-textSecondary font-mono uppercase">
                            {p.duration_days} Days
                          </span>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => openEditPlanModal(p)}
                            className="flex-1 bg-bgElevated border border-default hover:bg-bgSecondary text-textPrimary font-bold py-2 px-3 rounded text-xs transition-all duration-200 flex items-center justify-center gap-1.5 focus:outline-none focus:ring-1 focus:ring-volt"
                            aria-label={`Edit pricing for ${p.name}`}
                          >
                            <Edit className="h-3.5 w-3.5 text-textSecondary" />
                            <span>Modify</span>
                          </button>
                          
                          <button
                            onClick={() => handleDeletePlan(p.id, p.name)}
                            className="bg-bgElevated border border-default hover:bg-error/15 hover:border-error/30 text-textSecondary hover:text-error p-2 rounded transition-all duration-200 focus:outline-none focus:ring-1 focus:ring-error"
                            aria-label={`Delete plan ${p.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── TAB 3: OPERATING HOURS SCHEDULE ── */}
          {activeTab === 'hours' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-textPrimary">Facility Operating Hours</h2>
                <p className="text-xs text-textSecondary">Configure operating hours schedule and door controller weekly availability.</p>
              </div>

              <form onSubmit={handleSaveHours} className="bg-bgSecondary/20 border border-default rounded-xl p-6 space-y-4">
                
                <div className="divide-y divide-subtle">
                  {DAYS_OF_WEEK.map((day) => {
                    const dayConfig = hoursForm[day] || { is_open: true, open_time: '06:00', close_time: '22:00' };

                    return (
                      <div 
                        key={day}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            id={`toggle-${day}`}
                            type="checkbox"
                            checked={dayConfig.is_open}
                            onChange={(e) => {
                              setHoursForm({
                                ...hoursForm,
                                [day]: { ...dayConfig, is_open: e.target.checked }
                              });
                            }}
                            className="h-4.5 w-4.5 rounded border-default text-volt bg-bgPrimary focus:ring-volt focus:outline-none cursor-pointer"
                          />
                          <label 
                            htmlFor={`toggle-${day}`}
                            className="font-bold text-sm text-textPrimary capitalize select-none cursor-pointer"
                          >
                            {day}
                          </label>
                        </div>

                        {dayConfig.is_open ? (
                          <div className="flex items-center gap-3">
                            <div>
                              <label className="sr-only" htmlFor={`open-time-${day}`}>Opening time for {day}</label>
                              <input
                                id={`open-time-${day}`}
                                type="time"
                                value={dayConfig.open_time}
                                onChange={(e) => {
                                  setHoursForm({
                                    ...hoursForm,
                                    [day]: { ...dayConfig, open_time: e.target.value }
                                  });
                                }}
                                className="bg-bgPrimary border border-default px-3 py-1.5 rounded-lg text-xs font-mono text-textPrimary focus:outline-none"
                              />
                            </div>
                            
                            <span className="text-textMuted text-xs font-mono font-semibold">TO</span>

                            <div>
                              <label className="sr-only" htmlFor={`close-time-${day}`}>Closing time for {day}</label>
                              <input
                                id={`close-time-${day}`}
                                type="time"
                                value={dayConfig.close_time}
                                onChange={(e) => {
                                  setHoursForm({
                                    ...hoursForm,
                                    [day]: { ...dayConfig, close_time: e.target.value }
                                  });
                                }}
                                className="bg-bgPrimary border border-default px-3 py-1.5 rounded-lg text-xs font-mono text-textPrimary focus:outline-none"
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-textMuted font-mono uppercase tracking-wider bg-bgPrimary px-3 py-1.5 rounded-lg border border-default select-none">
                            Closed / Locked Gate
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-subtle flex justify-end">
                  <button
                    type="submit"
                    className="bg-volt hover:bg-volt/90 active:scale-98 text-bgPrimary font-bold py-2.5 px-6 rounded-lg text-xs tracking-wider uppercase transition-all duration-200 flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-volt"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save Weekly Scheduler</span>
                  </button>
                </div>

              </form>
            </div>
          )}

          {/* ── TAB 4: ACCESS & SECURITY PARAMETERS ── */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-textPrimary">Access Controls & Security Thresholds</h2>
                <p className="text-xs text-textSecondary">Manage rolling entry QR rotation limits and session tokens lifespan.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <form onSubmit={handleSaveSecurity} className="lg:col-span-2 space-y-6">
                  
                  <div className="bg-bgSecondary/20 border border-default rounded-xl p-6 space-y-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <label className="block text-xs font-semibold text-textSecondary" htmlFor="qr-ttl-select">
                          Biometrics Check-In QR TTL Rotation
                        </label>
                        <div 
                          className="relative cursor-help"
                          onMouseEnter={() => setHoveredTooltip('qrttl')}
                          onMouseLeave={() => setHoveredTooltip(null)}
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-textMuted hover:text-volt" />
                          {hoveredTooltip === 'qrttl' && (
                            <div className="absolute z-10 bottom-6 left-1/2 -translate-x-1/2 w-48 p-2 bg-bgElevated border border-default text-[10px] text-textSecondary rounded shadow-lg leading-relaxed">
                              Time limits for rolling biometric checks on the mobile app. Highly recommended to keep at 15s.
                            </div>
                          )}
                        </div>
                      </div>
                      <select
                        id="qr-ttl-select"
                        value={qrTtl}
                        onChange={(e) => setQrTtl(Number(e.target.value))}
                        className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                      >
                        {QR_REFRESH_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <label className="block text-xs font-semibold text-textSecondary" htmlFor="session-timeout-select">
                          SuperAdmin / Receptionist Auto-Logout Threshold
                        </label>
                        <div 
                          className="relative cursor-help"
                          onMouseEnter={() => setHoveredTooltip('timeout')}
                          onMouseLeave={() => setHoveredTooltip(null)}
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-textMuted hover:text-volt" />
                          {hoveredTooltip === 'timeout' && (
                            <div className="absolute z-10 bottom-6 left-1/2 -translate-x-1/2 w-48 p-2 bg-bgElevated border border-default text-[10px] text-textSecondary rounded shadow-lg leading-relaxed">
                              Session automatic termination duration window if administrator is idle.
                            </div>
                          )}
                        </div>
                      </div>
                      <select
                        id="session-timeout-select"
                        value={sessionTimeout}
                        onChange={(e) => setSessionTimeout(Number(e.target.value))}
                        className="w-full bg-bgPrimary border border-default px-3 py-2 rounded-lg text-sm text-textPrimary focus:outline-none"
                      >
                        {SESSION_TIMEOUT_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="bg-volt hover:bg-volt/90 active:scale-98 text-bgPrimary font-bold py-2.5 px-6 rounded-lg text-xs tracking-wider uppercase transition-all duration-200 flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-volt"
                    >
                      <Save className="h-4 w-4" />
                      <span>Apply Security Tokens</span>
                    </button>
                  </div>

                </form>

                <div className="bg-bgSecondary/40 border border-default rounded-xl p-6 h-fit space-y-4">
                  <h3 className="text-sm font-bold text-textPrimary flex items-center gap-2">
                    <Clock className="h-4 w-4 text-volt" />
                    <span>Access Controller Policies</span>
                  </h3>
                  <p className="text-xs text-textSecondary leading-relaxed">
                    PulseFit entry check-in gates operate using a rolling HMAC dynamic QR verification loop. 
                  </p>
                  <div className="p-3 bg-bgPrimary border border-default rounded-lg text-xs text-textSecondary flex items-start gap-2">
                    <Info className="h-4 w-4 text-volt shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      Decreasing QR TTL prevents pass-sharing via stale screenshots. Standard duration is 15 seconds.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* ── PLAN CREATE / EDIT MODAL DRAWER ── */}
      {isPlanModalOpen && (
        <div 
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsPlanModalOpen(false);
          }}
        >
          {/* Keyboard focus trap anchor */}
          <div className="absolute inset-0" onClick={() => setIsPlanModalOpen(false)} />
          
          <div className="relative bg-bgSecondary border border-default rounded-xl w-full max-w-lg overflow-hidden shadow-2xl z-10">
            <header className="px-6 py-4 border-b border-subtle flex items-center justify-between">
              <h3 id="modal-title" className="font-bold text-sm text-textPrimary flex items-center gap-2">
                <CreditCard className="h-4.5 w-4.5 text-volt" />
                <span>{editingPlan ? 'Modify Pricing Tier' : 'Configure New Pricing Tier'}</span>
              </h3>
              <button
                onClick={() => setIsPlanModalOpen(false)}
                className="text-textSecondary hover:text-textPrimary p-1 rounded-lg focus:outline-none focus:ring-1 focus:ring-volt"
                aria-label="Close modal dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <form onSubmit={handleSavePlan} className="p-6 space-y-4">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="plan-form-name">Plan Display Name</label>
                  <input
                    id="plan-form-name"
                    type="text"
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    className="w-full bg-bgPrimary border border-default rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt text-textPrimary font-semibold"
                    placeholder="e.g. Premium Monthly Plan"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="plan-form-price">Amount / Rate</label>
                  <input
                    id="plan-form-price"
                    type="number"
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: Number(e.target.value) })}
                    className="w-full bg-bgPrimary border border-default rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt font-mono font-bold text-volt"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="plan-form-currency">Currency</label>
                  <select
                    id="plan-form-currency"
                    value={planForm.currency}
                    onChange={(e) => setPlanForm({ ...planForm, currency: e.target.value })}
                    className="w-full bg-bgPrimary border border-default rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt text-textPrimary"
                  >
                    {CURRENCY_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="plan-form-duration">Duration (Days)</label>
                  <input
                    id="plan-form-duration"
                    type="number"
                    value={planForm.duration_days}
                    onChange={(e) => setPlanForm({ ...planForm, duration_days: Number(e.target.value) })}
                    className="w-full bg-bgPrimary border border-default rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt font-mono text-textPrimary"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="plan-form-sessions">Sessions Limit / Week</label>
                  <input
                    id="plan-form-sessions"
                    type="number"
                    value={planForm.max_sessions_per_week}
                    onChange={(e) => setPlanForm({ ...planForm, max_sessions_per_week: e.target.value })}
                    className="w-full bg-bgPrimary border border-default rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt font-mono text-textPrimary"
                    placeholder="Unlimited"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="plan-form-desc">Public Description</label>
                  <textarea
                    id="plan-form-desc"
                    rows={2}
                    value={planForm.description}
                    onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                    className="w-full bg-bgPrimary border border-default rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt text-textPrimary"
                    placeholder="Brief description of perks..."
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-textSecondary mb-1.5" htmlFor="plan-form-features">Perks & Features (One per line)</label>
                  <textarea
                    id="plan-form-features"
                    rows={3}
                    value={planForm.featuresText}
                    onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                    className="w-full bg-bgPrimary border border-default rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-volt focus:ring-1 focus:ring-volt text-textPrimary"
                    placeholder="e.g. Free Locker Access&#10;Shower Room Available"
                  />
                </div>

                <div className="flex items-center gap-3 col-span-2">
                  <input
                    id="plan-form-active"
                    type="checkbox"
                    checked={planForm.is_active}
                    onChange={(e) => setPlanForm({ ...planForm, is_active: e.target.checked })}
                    className="h-4.5 w-4.5 rounded border-default text-volt bg-bgPrimary focus:ring-volt cursor-pointer"
                  />
                  <label htmlFor="plan-form-active" className="text-xs font-semibold text-textSecondary select-none cursor-pointer">
                    Enable checkout availability for new members
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-subtle flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="bg-bgElevated border border-default hover:bg-bgSecondary text-textPrimary font-bold py-2.5 px-4 rounded-lg text-xs transition-all duration-200 focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-volt hover:bg-volt/90 active:scale-98 text-bgPrimary font-bold py-2.5 px-6 rounded-lg text-xs tracking-wider uppercase transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-volt"
                >
                  Save Subscription Plan
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

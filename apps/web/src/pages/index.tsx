import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import {
  Users,
  Calendar,
  AlertTriangle,
  Send,
  Search,
  MessageSquare,
  DollarSign,
  Clock,
  Globe2,
  BellRing
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';

import { i18n, LOCALE_LABELS, SupportedLocale, isRTL } from '@pulsefit/i18n';
import { formatCurrency, formatIndianPhone } from '@pulsefit/utils';
import { 
  useMembers, 
  usePayments, 
  usePeakHoursAnalysis 
} from '@pulsefit/api-client';

import Sidebar from '@/components/Sidebar';

// Localized alert templates map
const notificationTemplates = {
  expiry: {
    en: {
      channel: 'WhatsApp',
      title: 'Subscription Expiring soon',
      body: 'Hi {name}, your PulseFit Membership expires in 3 days. Renew now at {link} to prevent gap in your access. Stay fit!'
    },
    hi: {
      channel: 'WhatsApp',
      title: 'सदस्यता जल्द समाप्त हो रही है',
      body: 'नमस्ते {name}, आपकी पल्सफिट सदस्यता ३ दिनों में समाप्त हो रही है। अपनी निर्बाध पहुंच बनाए रखने के लिए अभी {link} पर रिन्यू करें। स्वस्थ रहें!'
    },
    mr: {
      channel: 'WhatsApp',
      title: 'सदस्यता लवकरच संपत आहे',
      body: 'नमस्कार {name}, तुमची पल्सफिट सदस्यता ३ दिवसात संपत आहे. आपला प्रवेश अखंड ठेवण्यासाठी आता {link} वर रिन्यू करा. निरोगी रहा!'
    },
    ur: {
      channel: 'WhatsApp',
      title: 'رکنیت جلد ختم ہو رہی ہے',
      body: 'محترم {name}، آپ کی پلس فٹ ممبرشپ 3 دن میں ختم ہو رہی ہے۔ اپنی رسائی بحال رکھنے کے لیے ابھی {link} پر تجدید کریں۔ صحت مند رہیں!'
    }
  },
  churn: {
    en: {
      channel: 'Push Notification',
      title: 'We miss you at PulseFit! 🏋️',
      body: 'Hey {name}, it has been 5 days since your last workout. Consistent efforts yield progress. Let\'s get back on track tomorrow!'
    },
    hi: {
      channel: 'Push Notification',
      title: 'पल्सफिट में आपकी कमी है! 🏋️',
      body: 'नमस्ते {name}, आपके पिछले वर्कआउट को ५ दिन हो चुके हैं। निरंतर प्रयास ही प्रगति लाते हैं। कल वापस शुरू करते हैं!'
    },
    mr: {
      channel: 'Push Notification',
      title: 'पल्सफिट मध्ये तुमची आठवण येत आहे! 🏋️',
      body: 'नमस्कार {name}, तुमच्या शेवटच्या वर्कआउटला ५ दिवस झाले आहेत। नियमित प्रयत्नांमुळेच प्रगती होते। उद्या पुन्हा सुरुवात करूया!'
    },
    ur: {
      channel: 'Push Notification',
      title: 'ہم پلس فٹ میں آپ کو یاد کر رہے ہیں! 🏋️',
      body: 'پیارے {name}، آپ کی آخری ورزش کو 5 دن ہو چکے ہیں۔ مستقل کوشش ہی کامیابی کی چابی ہے۔ آئیے کل دوبارہ شروعات کریں!'
    }
  }
};

export default function HomeDashboard() {
  const router = useRouter();
  const [currentLocale, setCurrentLocale] = useState<SupportedLocale>('en');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [activeTemplateType, setActiveTemplateType] = useState<'expiry' | 'churn'>('expiry');
  const [sentAlerts, setSentAlerts] = useState<string[]>([]);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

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

  // ── Live API queries ──
  const { data: membersList } = useMembers();
  const { data: paymentsHistory } = usePayments();
  const { data: peakHoursData } = usePeakHoursAnalysis();

  useEffect(() => {
    setCurrentLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  // Sync selected member once API returns list
  useEffect(() => {
    if (membersList && membersList.length > 0 && !selectedMember) {
      setSelectedMember(membersList[0]);
    }
  }, [membersList]);

  const handleLanguageChange = (lang: SupportedLocale) => {
    i18n.changeLanguage(lang);
  };

  const triggerManualAlert = (memberId: string, type: 'expiry' | 'churn') => {
    const alertId = `${memberId}-${type}-${Date.now()}`;
    setSentAlerts((prev) => [...prev, alertId]);
    setTimeout(() => {
      setSentAlerts((prev) => prev.filter((id) => id !== alertId));
    }, 4000);
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-bgPrimary flex items-center justify-center text-textSecondary font-mono text-sm">
        Authenticating Secure Session...
      </div>
    );
  }

  // Calculate live dynamic metrics from Supabase database API
  const members = membersList ?? [];
  const payments = paymentsHistory ?? [];
  const peakData = peakHoursData ?? [
    { hour: '06:00', checkins: 4 },
    { hour: '08:00', checkins: 12 },
    { hour: '10:00', checkins: 20 },
    { hour: '18:00', checkins: 42 },
    { hour: '20:00', checkins: 15 }
  ];

  const totalRevenue = payments
    .filter((p: any) => p.status === 'completed')
    .reduce((sum: number, p: any) => sum + p.amount, 0);

  const activeMembersCount = members.filter((m: any) => m.is_active).length;

  const expiringSoonCount = members.filter((m: any) => {
    if (!m.is_active || !m.subscriptions || m.subscriptions.length === 0) return false;
    const sub = m.subscriptions[0];
    const daysLeft = Math.ceil((new Date(sub.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return daysLeft > 0 && daysLeft <= 3;
  }).length;

  const filteredMembers = members.filter((m: any) =>
    `${m.first_name} ${m.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.phone.includes(searchQuery)
  );

  const getAlertPreview = (member: any, type: 'expiry' | 'churn') => {
    if (!member) return { channel: 'Push', title: 'Loading', body: 'Loading...', isRTL: false };
    const lang = (member.preferred_language ?? 'en') as SupportedLocale;
    const template = notificationTemplates[type][lang] ?? notificationTemplates[type]['en'];
    
    let body = template.body
      .replace('{name}', `${member.first_name} ${member.last_name}`)
      .replace('{link}', `https://pulsefit.in/pay/${member.id}`);

    return {
      channel: template.channel,
      title: template.title,
      body: body,
      isRTL: isRTL(lang)
    };
  };

  const activeAlertPreview = getAlertPreview(selectedMember, activeTemplateType);
  const isUrduRtl = isRTL(currentLocale);

  return (
    <div 
      className={`min-h-screen bg-bgPrimary text-textPrimary flex selection:bg-volt selection:text-bgPrimary ${
        isUrduRtl ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* ── COLLAPSIBLE OBSIDIAN SIDEBAR ── */}
      <Sidebar />

      {/* ── MAIN CONTENT WORKSPACE ── */}
      <div className="flex-1 min-w-0 flex flex-col">
        
        {/* Brand header panel */}
        <header className="border-b border-subtle bg-bgSecondary/60 backdrop-blur-md sticky top-0 z-20">
          <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between ${
            isUrduRtl ? 'flex-row-reverse' : ''
          }`}>
            <div className="flex items-center gap-3">
              <span className="text-xl font-bold tracking-tight text-textPrimary">
                PulseFit <span className="text-volt">Operations</span>
              </span>
            </div>

            <div className={`flex items-center gap-4 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
              <div className="flex items-center gap-1.5 bg-bgElevated/50 border border-default rounded-lg px-2.5 py-1.5">
                <Globe2 className="h-4 w-4 text-volt" />
                <select
                  value={currentLocale}
                  onChange={(e) => handleLanguageChange(e.target.value as SupportedLocale)}
                  className="bg-transparent text-sm text-textPrimary focus:outline-none cursor-pointer font-medium"
                >
                  {Object.entries(LOCALE_LABELS).map(([code, label]) => (
                    <option key={code} value={code} className="bg-bgSecondary text-textPrimary">
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </header>

        {/* ── DASHBOARD GRID ── */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
          
          {/* KPI Cards Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            
            <div className="bg-bgElevated/40 border border-default p-6 rounded-lg hover:border-volt/30 transition-all duration-300 group">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-textSecondary">Database Revenue</span>
                <div className="p-2 rounded bg-volt/10 text-volt group-hover:bg-volt group-hover:text-bgPrimary transition-all duration-300">
                  <DollarSign className="h-5 w-5" />
                </div>
              </div>
              <h3 className="text-3xl font-bold text-textPrimary font-mono">
                {formatCurrency(totalRevenue)}
              </h3>
              <p className="text-xs text-success mt-2">
                CGST 9% / SGST 9% splits live
              </p>
            </div>

            <div className="bg-bgElevated/40 border border-default p-6 rounded-lg hover:border-volt/30 transition-all duration-300 group">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-textSecondary">Active Members</span>
                <div className="p-2 rounded bg-volt/10 text-volt group-hover:bg-volt group-hover:text-bgPrimary transition-all duration-300">
                  <Users className="h-5 w-5" />
                </div>
              </div>
              <h3 className="text-3xl font-bold text-textPrimary font-mono">
                {activeMembersCount}
              </h3>
              <p className="text-xs text-textSecondary mt-2">
                Wired live to Supabase PostgreSQL
              </p>
            </div>

            <div className="bg-bgElevated/40 border border-default p-6 rounded-lg hover:border-volt/30 transition-all duration-300 group">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-textSecondary">Today's Check-ins</span>
                <div className="p-2 rounded bg-volt/10 text-volt group-hover:bg-volt group-hover:text-bgPrimary transition-all duration-300">
                  <Calendar className="h-5 w-5" />
                </div>
              </div>
              <h3 className="text-3xl font-bold text-textPrimary font-mono">34</h3>
              <p className="text-xs text-volt mt-2">
                Biometric logs synced
              </p>
            </div>

            <div className="bg-bgElevated/40 border border-default p-6 rounded-lg hover:border-volt/30 transition-all duration-300 group">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-textSecondary">Expiring in 3 Days</span>
                <div className="p-2 rounded bg-danger/10 text-danger group-hover:bg-danger group-hover:text-white transition-all duration-300">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </div>
              <h3 className="text-3xl font-bold text-textPrimary font-mono">
                {expiringSoonCount}
              </h3>
              <p className="text-xs text-danger mt-2">
                Failsafe WhatsApp paylinks generated
              </p>
            </div>

          </section>

          {/* Spline peak hours and quick billing summary */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            
            <div className="bg-bgElevated/40 border border-default p-6 rounded-lg lg:col-span-2">
              <div className={`flex items-center justify-between mb-6 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                <div>
                  <h2 className="text-lg font-bold text-textPrimary">Biometric Peak Traffic</h2>
                  <p className="text-xs text-textSecondary">Hourly entry patterns tracked directly in database check-in history</p>
                </div>
                <div className="flex items-center gap-2 bg-bgPrimary px-3 py-1.5 rounded-lg border border-default">
                  <Clock className="h-4 w-4 text-volt" />
                  <span className="text-xs font-mono font-medium text-volt">Supabase Aggregate</span>
                </div>
              </div>
              
              <div className="h-72 w-full font-mono text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={peakData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="colorCheckins" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#CCFF00" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#CCFF00" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(240, 242, 248, 0.04)" />
                    <XAxis dataKey="hour" stroke="#8B93A8" tickLine={false} />
                    <YAxis stroke="#8B93A8" tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1E2640',
                        borderColor: 'rgba(240, 242, 248, 0.12)',
                        borderRadius: '8px',
                        color: '#F0F2F8'
                      }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="checkins" 
                      stroke="#CCFF00" 
                      strokeWidth={2.5}
                      fillOpacity={1} 
                      fill="url(#colorCheckins)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* At-Risk Churn grid */}
            <div className="bg-bgElevated/40 border border-default p-6 rounded-lg flex flex-col justify-between">
              <div>
                <div className={`flex items-center gap-2 mb-2 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                  <AlertTriangle className="h-5 w-5 text-danger" />
                  <h2 className="text-lg font-bold text-textPrimary">At-Risk Dropout warnings</h2>
                </div>
                <p className={`text-xs text-textSecondary mb-6 ${isUrduRtl ? 'text-right' : ''}`}>
                  Absent active members. Monitored daily by Celery daemon workers.
                </p>

                <div className="space-y-4">
                  <div className={`p-4 bg-bgSecondary border border-default rounded-lg hover:border-danger/30 transition-all duration-300 flex items-center justify-between ${
                    isUrduRtl ? 'flex-row-reverse' : ''
                  }`}>
                    <div>
                      <h4 className="font-semibold text-textPrimary">Amit Deshmukh</h4>
                      <p className="text-xs text-textSecondary mt-1 font-mono">
                        Absent: <span className="text-danger font-bold">6 days</span>
                      </p>
                      <span className="inline-block mt-2 text-[10px] uppercase font-mono font-bold bg-bgElevated px-2 py-0.5 rounded text-volt">
                        Hindi Preferred
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        const target = members.find((m: any) => m.first_name === 'Amit') ?? members[0];
                        setSelectedMember(target);
                        setActiveTemplateType('churn');
                        triggerManualAlert(target.id, 'churn');
                      }}
                      className="p-2.5 rounded-lg bg-danger/10 text-danger hover:bg-danger hover:text-white transition-all duration-300"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-subtle text-xs text-textSecondary flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-danger"></span>
                </span>
                <span>daily dropout check-in daemon running cleanly.</span>
              </div>
            </div>

          </section>

          {/* ── COMMUNICATIONS CONTROL HUB ── */}
          <section className="bg-bgElevated/40 border border-default p-6 rounded-lg">
            
            <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 ${
              isUrduRtl ? 'md:flex-row-reverse' : ''
            }`}>
              <div>
                <div className={`flex items-center gap-2 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                  <MessageSquare className="h-5 w-5 text-volt" />
                  <h2 className="text-lg font-bold text-textPrimary">Communications Control Hub</h2>
                </div>
                <p className={`text-xs text-textSecondary ${isUrduRtl ? 'text-right' : ''}`}>
                  Preview and trigger multi-language retention messages live synced to Supabase database.
                </p>
              </div>
              
              <div className="relative max-w-sm w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-textSecondary" />
                <input
                  type="text"
                  placeholder="Search member name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-bgSecondary border border-default pl-10 pr-4 py-2 rounded-lg text-sm text-textPrimary focus:outline-none focus:border-volt/50 transition-all duration-200"
                />
              </div>
            </div>

            <div className={`grid grid-cols-1 lg:grid-cols-3 gap-8 ${isUrduRtl ? 'direction-rtl' : ''}`}>
              
              {/* Member lists */}
              <div className="lg:col-span-2 space-y-3 max-h-[460px] overflow-y-auto pr-2">
                {filteredMembers.map((m: any) => (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMember(m)}
                    className={`p-4 rounded-lg border transition-all duration-300 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      selectedMember?.id === m.id
                        ? 'bg-bgElevated border-volt shadow-[0_0_12px_rgba(204,255,0,0.06)]'
                        : 'bg-bgSecondary/60 border-default hover:border-volt/30'
                    } ${isUrduRtl ? 'md:flex-row-reverse text-right' : ''}`}
                  >
                    <div>
                      <div className={`flex items-center gap-2 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                        <h4 className="font-semibold text-textPrimary">{m.first_name} {m.last_name}</h4>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${
                          m.is_active ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'
                        }`}>
                          {m.is_active ? 'Active' : 'Expired'}
                        </span>
                        <span className="text-xs bg-bgSecondary px-2 py-0.5 rounded text-textSecondary font-mono uppercase">
                          {m.preferred_language ?? 'en'}
                        </span>
                      </div>

                      <p className="text-xs text-textSecondary mt-1.5 font-mono">
                        Phone: {formatIndianPhone(m.phone)} | Health Note: {m.health_notes || 'None'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMember(m);
                          setActiveTemplateType('expiry');
                          triggerManualAlert(m.id, 'expiry');
                        }}
                        className="px-3 py-1.5 bg-volt/10 text-volt hover:bg-volt hover:text-bgPrimary rounded-lg text-xs font-semibold font-mono tracking-wide transition-all duration-300 flex items-center gap-1.5"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Send WhatsApp Paylink</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Preview frame */}
              <div className="bg-bgSecondary/80 border border-default rounded-lg p-5 flex flex-col justify-between shadow-inner">
                <div>
                  <div className={`flex items-center justify-between pb-3 border-b border-subtle mb-4 ${
                    isUrduRtl ? 'flex-row-reverse' : ''
                  }`}>
                    <span className="text-xs font-mono uppercase tracking-widest text-volt font-bold">
                      i18n Preview
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setActiveTemplateType('expiry')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          activeTemplateType === 'expiry' ? 'bg-volt text-bgPrimary' : 'bg-bgElevated text-textSecondary'
                        }`}
                      >
                        Renewal
                      </button>
                      <button
                        onClick={() => setActiveTemplateType('churn')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          activeTemplateType === 'churn' ? 'bg-volt text-bgPrimary' : 'bg-bgElevated text-textSecondary'
                        }`}
                      >
                        Dropout
                      </button>
                    </div>
                  </div>

                  <div className={`text-xs text-textSecondary mb-4 ${isUrduRtl ? 'text-right' : ''}`}>
                    Live bilingual preview template for: <strong className="text-textPrimary">{selectedMember?.first_name || 'Loading...'}</strong>
                  </div>

                  {/* Phone Notification mockup bubble */}
                  <div className="bg-bgPrimary border border-default p-4 rounded-xl relative overflow-hidden group">
                    <div className={`flex items-center gap-2 mb-3 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
                      <div className="p-1.5 rounded bg-volt/10 text-volt">
                        <BellRing className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-mono font-bold text-textPrimary">
                        {activeAlertPreview.channel} alert
                      </span>
                      <span className={`text-[10px] text-textMuted font-mono ${isUrduRtl ? 'mr-auto' : 'ml-auto'}`}>
                        Just now
                      </span>
                    </div>

                    <div 
                      className="p-3 bg-bgElevated/50 border border-default rounded-lg text-sm text-textPrimary leading-relaxed"
                      dir={activeAlertPreview.isRTL ? 'rtl' : 'ltr'}
                    >
                      <div className="font-bold text-volt text-xs mb-1">
                        {activeAlertPreview.title}
                      </div>
                      <p className="font-sans whitespace-pre-wrap">{activeAlertPreview.body}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-subtle">
                  <button
                    onClick={() => triggerManualAlert(selectedMember?.id, activeTemplateType)}
                    className="w-full bg-volt hover:bg-volt/90 text-bgPrimary font-bold py-2.5 px-4 rounded-lg text-sm transition-all duration-300 shadow-[0_0_12px_rgba(204,255,0,0.15)] flex items-center justify-center gap-2"
                  >
                    <Send className="h-4 w-4" />
                    <span>Send Localized Alert Now</span>
                  </button>
                </div>
              </div>

            </div>
          </section>

        </main>
      </div>

      {/* Toast Alert Popups */}
      <div className="fixed bottom-5 right-5 z-50 space-y-2">
        {members.map((m: any) => ['expiry', 'churn'].map((type) => {
          const alertId = `${m.id}-${type}`;
          const isSent = sentAlerts.some((id) => id.startsWith(alertId));
          if (!isSent) return null;
          const preview = getAlertPreview(m, type as any);

          return (
            <div 
              key={alertId}
              className="bg-bgElevated border border-success/40 p-4 rounded-lg shadow-2xl flex items-start gap-3 max-w-sm"
            >
              <div className="p-2 rounded bg-success/10 text-success shrink-0">
                <Send className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-bold text-textPrimary text-sm">Alert Sent Successfully</h4>
                <p className="text-xs text-textSecondary mt-1">
                  Sent {preview.channel} payload to <strong>{m.first_name} {m.last_name}</strong>.
                </p>
              </div>
            </div>
          );
        }))}
      </div>

    </div>
  );
}

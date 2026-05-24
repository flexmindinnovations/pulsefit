import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Receipt,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  UserCheck,
  MessageSquare,
  Shield,
} from 'lucide-react';
import { i18n, SupportedLocale, isRTL } from '@pulsefit/i18n';
import { useLogout } from '@pulsefit/api-client';

export default function Sidebar() {
  const router = useRouter();
  const logoutMutation = useLogout();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [locale, setLocale] = useState<SupportedLocale>('en');

  useEffect(() => {
    setLocale(i18n.language as SupportedLocale);
  }, [i18n.language]);

  const isUrduRtl = isRTL(locale);

  const menuItems = [
    {
      label: locale === 'ur' ? 'ڈیش بورڈ' : locale === 'hi' ? 'डैशबोर्ड' : locale === 'mr' ? 'डॅशबोर्ड' : 'Dashboard',
      icon: LayoutDashboard,
      path: '/'
    },
    {
      label: locale === 'ur' ? 'ممبرز' : locale === 'hi' ? 'सदस्य' : locale === 'mr' ? 'सदस्य' : 'Members Hub',
      icon: Users,
      path: '/members'
    },
    {
      label: locale === 'ur' ? 'کلاسز' : locale === 'hi' ? 'क्लास शेड्यूलर' : locale === 'mr' ? 'क्लास शेड्यूलर' : 'Class Schedule',
      icon: CalendarDays,
      path: '/classes'
    },
    {
      label: locale === 'ur' ? 'حاضری' : locale === 'hi' ? 'उपस्थिति' : locale === 'mr' ? 'उपस्थिती' : 'Attendance',
      icon: ClipboardList,
      path: '/attendance'
    },
    {
      label: locale === 'ur' ? 'ادائیگیاں' : locale === 'hi' ? 'भुगतान और GST' : locale === 'mr' ? 'पेमेंट्स आणि GST' : 'Billing & GST',
      icon: Receipt,
      path: '/payments'
    },
    {
      label: locale === 'ur' ? 'ٹرینرز' : locale === 'hi' ? 'ट्रेनर्स' : locale === 'mr' ? 'ट्रेनर्स' : 'Trainers',
      icon: UserCheck,
      path: '/trainers'
    },
    {
      label: locale === 'ur' ? 'مواصلات' : locale === 'hi' ? 'संचार' : locale === 'mr' ? 'संवाद' : 'Communications',
      icon: MessageSquare,
      path: '/communications'
    },
    {
      label: locale === 'ur' ? 'ترتیبات' : locale === 'hi' ? 'सेटिंग्स' : locale === 'mr' ? 'सेटिंग्ज' : 'Settings',
      icon: Settings,
      path: '/settings'
    },
    {
      label: locale === 'ur' ? 'صارفین' : locale === 'hi' ? 'उपयोगकर्ता' : locale === 'mr' ? 'वापरकर्ते' : 'User Management',
      icon: Shield,
      path: '/users'
    },
  ];

  return (
    <aside 
      style={{ transition: 'width 300ms cubic-bezier(0.4, 0, 0.2, 1)' }}
      className={`bg-bgSecondary border-default shrink-0 flex flex-col justify-between sticky top-0 h-screen z-30 ${
        isCollapsed ? 'w-20' : 'w-64'
      } ${
        isUrduRtl ? 'border-l' : 'border-r'
      }`}
    >
      {/* ── TOP SECTION: LOGO BRAND ── */}
      <div>
        <div className={`h-16 flex items-center px-4 border-b border-subtle ${
          isUrduRtl ? 'flex-row-reverse justify-between' : 'justify-between'
        }`}>
          {!isCollapsed && (
            <div className={`flex items-center gap-2.5 ${isUrduRtl ? 'flex-row-reverse' : ''}`}>
              <div className="h-8 w-8 rounded-lg bg-volt flex items-center justify-center font-bold text-bgPrimary text-base shadow-[0_0_12px_rgba(204,255,0,0.3)]">
                PF
              </div>
              <span className="font-extrabold text-lg tracking-tight text-textPrimary">
                PULSE<span className="text-volt">FIT</span>
              </span>
            </div>
          )}

          {isCollapsed && (
            <div className="h-8 w-8 rounded-lg bg-volt flex items-center justify-center font-bold text-bgPrimary mx-auto shadow-[0_0_10px_rgba(204,255,0,0.3)]">
              PF
            </div>
          )}

          {/* Collapse trigger button */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 rounded-lg border border-default bg-bgElevated hover:border-volt/30 text-textSecondary hover:text-volt transition-all duration-200 hidden sm:inline-block"
          >
            {isCollapsed ? (
              isUrduRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
            ) : (
              isUrduRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* ── NAVIGATION LIST ── */}
        <nav className="p-3 space-y-1.5">
          {menuItems.map((item, idx) => {
            const Icon = item.icon;
            const isActive = router.pathname === item.path;
            return (
              <Link 
                key={idx} 
                href={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                  isActive 
                    ? 'bg-volt/10 text-volt border border-volt/20' 
                    : 'text-textSecondary hover:text-textPrimary hover:bg-bgElevated/50 border border-transparent'
                } ${
                  isUrduRtl ? 'flex-row-reverse text-right' : ''
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${
                  isActive ? 'text-volt' : 'text-textSecondary group-hover:text-textPrimary'
                }`} />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* ── BOTTOM SECTION: PROFILE LOGOUT ── */}
      <div className="p-3 border-t border-subtle">
        <button
          onClick={() => logoutMutation.mutate()}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-danger hover:bg-danger/10 transition-all duration-200 ${
            isUrduRtl ? 'flex-row-reverse text-right' : ''
          }`}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!isCollapsed && (
            <span>
              {locale === 'ur' ? 'لاگ آؤٹ' : locale === 'hi' ? 'लॉग आउट' : locale === 'mr' ? 'लॉग आउट' : 'Logout Session'}
            </span>
          )}
        </button>
      </div>

    </aside>
  );
}

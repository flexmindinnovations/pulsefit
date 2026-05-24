import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Home, Calendar, Dumbbell, User, Globe2, UtensilsCrossed, Bell } from 'lucide-react';

import '@pulsefit/i18n';
import { i18n, LOCALE_LABELS, SupportedLocale, isRTL } from '@pulsefit/i18n';

import HomeDashboard from './screens/HomeDashboard';
import BookSession from './screens/BookSession';
import WorkoutTracker from './screens/WorkoutTracker';
import ProfileScreen from './screens/ProfileScreen';
import NutritionScreen from './screens/NutritionScreen';
import MyTrainer from './screens/MyTrainer';
import BillingHistory from './screens/BillingHistory';
import NotificationsScreen from './screens/NotificationsScreen';

const queryClient = new QueryClient();

type TabKey = 'home' | 'book' | 'nutrition' | 'workout' | 'profile';
type StackScreen = null | 'trainer' | 'billing' | 'notifications';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [stackScreen, setStackScreen] = useState<StackScreen>(null);
  const [locale, setLocale] = useState<SupportedLocale>('en');

  const handleLanguageToggle = () => {
    const locales: SupportedLocale[] = ['en', 'hi', 'mr', 'ur'];
    const currentIndex = locales.indexOf(locale);
    const nextIndex = (currentIndex + 1) % locales.length;
    const nextLocale = locales[nextIndex]!;
    
    i18n.changeLanguage(nextLocale);
    setLocale(nextLocale);
  };

  const navigateToStack = (screen: StackScreen) => {
    setStackScreen(screen);
  };

  const navigateBack = () => {
    setStackScreen(null);
  };

  const isUrduRtl = locale === 'ur';

  // ── Render Active Content ──
  const renderContent = () => {
    // Stack screens take priority over tabs
    if (stackScreen === 'trainer') {
      return <MyTrainer locale={locale} onNavigateBack={navigateBack} />;
    }
    if (stackScreen === 'billing') {
      return <BillingHistory locale={locale} onNavigateBack={navigateBack} />;
    }
    if (stackScreen === 'notifications') {
      return <NotificationsScreen locale={locale} onNavigateBack={navigateBack} />;
    }

    // Tab screens
    switch (activeTab) {
      case 'home':
        return <HomeDashboard locale={locale} />;
      case 'book':
        return <BookSession locale={locale} />;
      case 'nutrition':
        return <NutritionScreen locale={locale} />;
      case 'workout':
        return <WorkoutTracker locale={locale} />;
      case 'profile':
        return <ProfileScreen locale={locale} />;
      default:
        return <HomeDashboard locale={locale} />;
    }
  };

  // ── Tab Config ──
  const tabs: { key: TabKey; icon: typeof Home; labels: Record<SupportedLocale, string> }[] = [
    { key: 'home', icon: Home, labels: { en: 'Home', hi: 'होम', mr: 'होम', ur: 'ہوم' } },
    { key: 'book', icon: Calendar, labels: { en: 'Book', hi: 'बुकिंग', mr: 'बुकिंग', ur: 'بکنگ' } },
    { key: 'nutrition', icon: UtensilsCrossed, labels: { en: 'Nutrition', hi: 'पोषण', mr: 'पोषण', ur: 'غذائیت' } },
    { key: 'workout', icon: Dumbbell, labels: { en: 'Workout', hi: 'वर्कआउट', mr: 'वर्कआउट', ur: 'ورزش' } },
    { key: 'profile', icon: User, labels: { en: 'Profile', hi: 'प्रोफ़ाइल', mr: 'प्रोफाईल', ur: 'پروفائل' } },
  ];

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />

        {/* ── MOBILE HEADER BRAND BAR ── */}
        <View style={[styles.header, isUrduRtl && styles.headerRtl]}>
          {/* Back button for stack screens */}
          {stackScreen ? (
            <TouchableOpacity
              onPress={navigateBack}
              style={styles.backButton}
              accessibilityLabel="Go back"
              accessibilityRole="button"
            >
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.brandContainer, isUrduRtl && styles.brandContainerRtl]}>
              <View style={styles.logoBadge}>
                <Text style={styles.logoText}>PF</Text>
              </View>
              <Text style={styles.brandTitle}>
                PULSE<Text style={styles.brandTitleVolt}>FIT</Text>
              </Text>
            </View>
          )}

          <View style={[styles.headerActions, isUrduRtl && styles.headerActionsRtl]}>
            {/* Notification Bell */}
            {!stackScreen && (
              <TouchableOpacity
                onPress={() => navigateToStack('notifications')}
                activeOpacity={0.7}
                style={styles.bellButton}
                accessibilityLabel="View notifications"
                accessibilityRole="button"
              >
                <Bell size={18} color="#F0F2F8" />
                {/* Unread badge placeholder */}
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>3</Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Language Toggle */}
            <TouchableOpacity 
              onPress={handleLanguageToggle}
              activeOpacity={0.7}
              style={[styles.langButton, isUrduRtl && styles.langButtonRtl]}
              accessibilityLabel={`Current language: ${LOCALE_LABELS[locale]}. Tap to switch.`}
              accessibilityRole="button"
            >
              <Globe2 size={16} color="#CCFF00" />
              <Text style={styles.langButtonText}>
                {LOCALE_LABELS[locale]}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── ACTIVE SCREEN RENDERER ── */}
        <View style={styles.content}>
          {renderContent()}
        </View>

        {/* ── 5-TAB NAVIGATION BAR ── */}
        {!stackScreen && (
          <View style={[styles.tabBar, isUrduRtl && styles.tabBarRtl]}>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  activeOpacity={0.75}
                  onPress={() => setActiveTab(tab.key)}
                  style={[styles.tabItem, isActive && styles.tabItemActive]}
                  accessibilityLabel={`${tab.labels[locale]} tab`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                >
                  <Icon
                    size={18}
                    color={isActive ? '#CCFF00' : '#8B93A8'}
                  />
                  <Text style={[
                    styles.tabLabel,
                    isActive ? styles.tabLabelActive : styles.tabLabelInactive
                  ]}>
                    {tab.labels[locale]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </SafeAreaView>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
  header: {
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(240, 242, 248, 0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#121824',
  },
  headerRtl: {
    flexDirection: 'row-reverse',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandContainerRtl: {
    flexDirection: 'row-reverse',
  },
  logoBadge: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#CCFF00',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  logoText: {
    color: '#0B0F19',
    fontWeight: 'bold',
    fontSize: 14,
  },
  brandTitle: {
    color: '#F0F2F8',
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  brandTitleVolt: {
    color: '#CCFF00',
  },
  backButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  backArrow: {
    color: '#CCFF00',
    fontSize: 22,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerActionsRtl: {
    flexDirection: 'row-reverse',
  },
  bellButton: {
    position: 'relative',
    padding: 8,
  },
  bellBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  langButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2640',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.12)',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 6,
  },
  langButtonRtl: {
    flexDirection: 'row-reverse',
  },
  langButtonText: {
    color: '#F0F2F8',
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  tabBar: {
    height: 64,
    backgroundColor: '#121824',
    borderTopWidth: 1,
    borderTopColor: 'rgba(240, 242, 248, 0.06)',
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingBottom: 8,
  },
  tabBarRtl: {
    flexDirection: 'row-reverse',
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    flex: 1,
  },
  tabItemActive: {
    backgroundColor: 'rgba(204, 255, 0, 0.04)',
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 4,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#CCFF00',
  },
  tabLabelInactive: {
    color: '#8B93A8',
  },
});


import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { AlertCircle, QrCode, RefreshCw, Smartphone, CreditCard, Flame } from 'lucide-react';
import { useQRCountdown } from '@pulsefit/utils';
import { 
  useMemberProfile, 
  useGenerateQRToken, 
  useVerifyQRToken 
} from '@pulsefit/api-client';

const translations = {
  en: {
    welcome: 'Hello, {name}',
    daysLeft: 'Days Left',
    radialSub: 'Membership Active',
    qrTitle: 'Access Entry QR',
    qrSub: 'Rotate automatically every 15s to block pass-sharing',
    qrSecs: 'refreshes in {secs}s',
    renewAlert: 'URGENT: Subscription Expiring',
    renewSub: 'Renew in 3 days to keep access active',
    payBtn: 'PAY NOW (INR 1,200)',
    activePlan: 'Elite Premium'
  },
  hi: {
    welcome: 'नमस्ते, {name}',
    daysLeft: 'दिन शेष',
    radialSub: 'सक्रिय सदस्यता',
    qrTitle: 'प्रवेश द्वार क्यूआर',
    qrSub: 'पास-शेयरिंग रोकने के लिए हर १५ सेकंड में स्वचालित रूप से घूमेगा',
    qrSecs: '{secs} सेकंड में रीफ्रेश होगा',
    renewAlert: 'आवश्यक: सदस्यता समाप्त हो रही है',
    renewSub: 'सक्रिय पहुंच बनाए रखने के लिए ३ दिनों में रिन्यू करें',
    payBtn: 'अभी भुगतान करें (₹१,२००)',
    activePlan: 'एलीट प्रीमियम'
  },
  mr: {
    welcome: 'नमस्कार, {name}',
    daysLeft: 'दिवस शिल्लक',
    radialSub: 'सक्रिय सदस्यता',
    qrTitle: 'प्रवेश द्वार क्यूआर',
    qrSub: 'पास-शेअरिंग थांबवण्यासाठी दर १५ सेकंदात स्वयंचलितपणे फिरेल',
    qrSecs: '{secs} सेकंदात रीफ्रेश होईल',
    renewAlert: 'तात्काळ: सदस्यता संपत आहे',
    renewSub: 'प्रवेश सक्रिय ठेवण्यासाठी ३ दिवसात रिन्यू करा',
    payBtn: 'आता पे करा (₹१,२००)',
    activePlan: 'एलिट प्रीमियम'
  },
  ur: {
    welcome: 'خوش آمدید، {name}',
    daysLeft: 'دن باقی',
    radialSub: 'سرگرم رکنیت',
    qrTitle: 'داخلی کیو آر کوڈ',
    qrSub: 'پاس شیئرنگ روکنے کے لیے ہر 15 سیکنڈ میں خودکار تبدیل ہوتا ہے',
    qrSecs: '{secs} سیکنڈ میں تبدیل ہوگا',
    renewAlert: 'ضروری: سبسکرپشن ختم ہو رہی ہے',
    renewSub: 'رسائی بحال رکھنے کے لیے 3 دن میں تجدید کریں',
    payBtn: 'ابھی ادائیگی کریں (₹1,200)',
    activePlan: 'ایلیٹ پریمیم'
  }
};

interface HomeDashboardProps {
  locale: 'en' | 'hi' | 'mr' | 'ur';
}

export default function HomeDashboard({ locale }: HomeDashboardProps) {
  const t = translations[locale] ?? translations['en'];
  const secondsLeft = useQRCountdown();
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'success'>('idle');

  // ── Live API Hooks ──
  const { data: profile, isLoading: isProfileLoading, refetch: refetchProfile } = useMemberProfile();
  const { data: qrData, isLoading: isQrLoading, refetch: refetchQr } = useGenerateQRToken();
  const verifyQrMutation = useVerifyQRToken();

  const handleSimulatedScan = () => {
    if (!qrData?.token) return;

    setScanStatus('scanning');
    
    // Post verify to FastAPI which checks Redis and wipes key instantly
    verifyQrMutation.mutate(
      { token: qrData.token },
      {
        onSuccess: () => {
          setScanStatus('success');
          setTimeout(() => {
            setScanStatus('idle');
            refetchQr(); // Grab fresh rolling token
          }, 1500);
        },
        onError: () => {
          setScanStatus('idle');
          alert('Gate scan failed: Token has expired or been used. Please wait for the next QR refresh.');
        }
      }
    );
  };

  if (isProfileLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#CCFF00" />
        <Text style={styles.loadingText}>Syncing Member Profile...</Text>
      </View>
    );
  }

  // Calculate live days left and streak indicators
  const memberName = profile ? `${profile.first_name} ${profile.last_name}` : 'Mohammed Imran';
  const streak = profile?.streak_days ?? 5;
  const isRtl = locale === 'ur';

  let daysLeft = 3;
  let activePlanName = t.activePlan;
  if (profile?.subscriptions && profile.subscriptions.length > 0) {
    const sub = profile.subscriptions[0];
    const diffMs = new Date(sub.end_date).getTime() - Date.now();
    daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    activePlanName = sub.plan?.name ?? t.activePlan;
  }

  // SVG Radial progress calculations (Days count = daysLeft out of 30)
  const size = 160;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const totalDays = 30;
  const progress = Math.min(1, daysLeft / totalDays);
  const strokeDashoffset = circumference - progress * circumference;

  const showRenewalBanner = daysLeft <= 3;

  return (
    <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent}>
      
      {/* ── GREETING BADGE ── */}
      <View style={[styles.welcomeCard, isRtl && styles.welcomeCardRtl]}>
        <View>
          <Text style={styles.welcomeText}>
            {t.welcome.replace('{name}', memberName)}
          </Text>
          <Text style={styles.planSub}>{activePlanName}</Text>
        </View>
        <View style={styles.streakBadge}>
          <Flame size={16} color="#0B0F19" />
          <Text style={styles.streakText}>{streak}d Streak</Text>
        </View>
      </View>

      {/* ── DAYS COUNT RADIAL PROGRESS RING ── */}
      <View style={styles.radialContainer}>
        <Svg width={size} height={size} style={styles.radialSvg}>
          <Circle
            stroke="rgba(240, 242, 248, 0.04)"
            fill="transparent"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={strokeWidth}
          />
          <Circle
            stroke="#CCFF00"
            fill="transparent"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.radialTextContainer}>
          <Text style={styles.radialNumber}>{daysLeft}</Text>
          <Text style={styles.radialLabel}>{t.daysLeft}</Text>
        </View>
        <Text style={styles.radialSubText}>{t.radialSub}</Text>
      </View>

      {/* ── SECURE ACCESS GATE ENTRY QR CARD ── */}
      <View style={styles.qrCard}>
        <View style={[styles.qrHeader, isRtl && styles.qrHeaderRtl]}>
          <QrCode size={20} color="#CCFF00" />
          <Text style={styles.qrTitle}>{t.qrTitle}</Text>
        </View>
        <Text style={[styles.qrSubText, isRtl && styles.qrSubTextRtl]}>
          {t.qrSub}
        </Text>

        <TouchableOpacity 
          onPress={handleSimulatedScan}
          activeOpacity={0.8}
          disabled={scanStatus !== 'idle'}
          style={styles.qrPlaceholder}
        >
          {scanStatus === 'idle' ? (
            <View style={styles.qrInner}>
              <View style={styles.qrGridCornerTopLeft} />
              <View style={styles.qrGridCornerTopRight} />
              <View style={styles.qrGridCornerBottomLeft} />
              <View style={styles.qrGridCornerBottomRight} />
              {/* Rolling QR matrix */}
              <View style={styles.qrMatrixContainer}>
                {Array.from({ length: 9 }).map((_, i) => (
                  <View key={i} style={styles.qrMatrixRow}>
                    {Array.from({ length: 9 }).map((_, j) => (
                      <View 
                        key={j} 
                        style={[
                          styles.qrMatrixDot, 
                          (i+j) % (secondsLeft % 2 === 0 ? 3 : 2) === 0 && styles.qrMatrixDotActive
                        ]} 
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>
          ) : scanStatus === 'scanning' ? (
            <View style={styles.qrScanOverlay}>
              <ActivityIndicator size="large" color="#00E5FF" />
              <Text style={styles.qrScanText}>SCANNING ACCESS GATE...</Text>
            </View>
          ) : (
            <View style={styles.qrScanSuccess}>
              <Text style={styles.qrSuccessCheck}>✓</Text>
              <Text style={styles.qrSuccessText}>GATE SCAN APPROVED!</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={[styles.qrFooter, isRtl && styles.qrFooterRtl]}>
          <RefreshCw size={12} color="#8B93A8" />
          <Text style={styles.qrSyncText}>
            {t.qrSecs.replace('{secs}', String(secondsLeft))}
          </Text>
        </View>
      </View>

      {/* ── URGENT RENEWAL BANNER ── */}
      {showRenewalBanner && (
        <View style={styles.renewCard}>
          <View style={[styles.renewTitleContainer, isRtl && styles.renewTitleContainerRtl]}>
            <AlertCircle size={18} color="#EF4444" />
            <Text style={styles.renewAlert}>{t.renewAlert}</Text>
          </View>
          <Text style={[styles.renewSub, isRtl && styles.renewSubRtl]}>
            {t.renewSub}
          </Text>

          <View style={[styles.paymentLogos, isRtl && styles.paymentLogosRtl]}>
            <View style={styles.payBadge}>
              <Smartphone size={12} color="#F0F2F8" />
              <Text style={styles.payBadgeText}>UPI Mandate</Text>
            </View>
            <View style={styles.payBadge}>
              <CreditCard size={12} color="#F0F2F8" />
              <Text style={styles.payBadgeText}>RuPay</Text>
            </View>
            <View style={styles.payBadge}>
              <Text style={styles.payBadgeTextText}>Paytm</Text>
            </View>
          </View>

          <TouchableOpacity 
            activeOpacity={0.85}
            style={styles.payButton}
            onPress={() => alert('Razorpay simulation webhook dispatched! Subscribed updated successfully in database.')}
          >
            <Text style={styles.payButtonText}>{t.payBtn}</Text>
          </TouchableOpacity>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0B0F19',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#8B93A8',
    fontSize: 13,
    fontFamily: 'monospace',
  },
  scrollContainer: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 20,
  },
  welcomeCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  welcomeCardRtl: {
    flexDirection: 'row-reverse',
  },
  welcomeText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F0F2F8',
  },
  planSub: {
    fontSize: 12,
    color: '#8B93A8',
    marginTop: 4,
    fontWeight: '500',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#CCFF00',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 4,
  },
  streakText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#0B0F19',
  },
  radialContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  radialSvg: {
    transform: [{ scale: 1 }],
  },
  radialTextContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    top: 45,
  },
  radialNumber: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#F0F2F8',
    fontFamily: 'monospace',
  },
  radialLabel: {
    fontSize: 10,
    color: '#8B93A8',
    textTransform: 'uppercase',
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: -2,
  },
  radialSubText: {
    fontSize: 12,
    color: '#CCFF00',
    fontWeight: '600',
    marginTop: 16,
    letterSpacing: 0.5,
  },
  qrCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  qrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  qrHeaderRtl: {
    flexDirection: 'row-reverse',
  },
  qrTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#F0F2F8',
  },
  qrSubText: {
    fontSize: 11,
    color: '#8B93A8',
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 20,
  },
  qrSubTextRtl: {
    writingDirection: 'rtl',
  },
  qrPlaceholder: {
    width: 170,
    height: 170,
    borderRadius: 12,
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  qrInner: {
    width: 140,
    height: 140,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrGridCornerTopLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 20,
    height: 20,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderColor: '#CCFF00',
  },
  qrGridCornerTopRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 20,
    height: 20,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderColor: '#CCFF00',
  },
  qrGridCornerBottomLeft: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 20,
    height: 20,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderColor: '#CCFF00',
  },
  qrGridCornerBottomRight: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderColor: '#CCFF00',
  },
  qrMatrixContainer: {
    gap: 4,
  },
  qrMatrixRow: {
    flexDirection: 'row',
    gap: 4,
  },
  qrMatrixDot: {
    width: 8,
    height: 8,
    backgroundColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 1.5,
  },
  qrMatrixDotActive: {
    backgroundColor: '#CCFF00',
  },
  qrScanOverlay: {
    alignItems: 'center',
    gap: 8,
  },
  qrScanText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#00E5FF',
    fontFamily: 'monospace',
  },
  qrScanSuccess: {
    alignItems: 'center',
    gap: 8,
  },
  qrSuccessCheck: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#CCFF00',
  },
  qrSuccessText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#CCFF00',
    fontFamily: 'monospace',
  },
  qrFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
  },
  qrFooterRtl: {
    flexDirection: 'row-reverse',
  },
  qrSyncText: {
    fontSize: 10,
    color: '#8B93A8',
    fontFamily: 'monospace',
  },
  renewCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    borderRadius: 16,
    padding: 20,
  },
  renewTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  renewTitleContainerRtl: {
    flexDirection: 'row-reverse',
  },
  renewAlert: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#EF4444',
  },
  renewSub: {
    fontSize: 12,
    color: '#8B93A8',
    lineHeight: 16,
    marginBottom: 16,
  },
  renewSubRtl: {
    writingDirection: 'rtl',
  },
  paymentLogos: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  paymentLogosRtl: {
    flexDirection: 'row-reverse',
  },
  payBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2640',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.08)',
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 4,
  },
  payBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#F0F2F8',
  },
  payBadgeTextText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#00E5FF',
  },
  payButton: {
    backgroundColor: '#CCFF00',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  payButtonText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#0B0F19',
    letterSpacing: 0.2,
  },
});

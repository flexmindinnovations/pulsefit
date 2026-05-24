import React from 'react';
import { StyleSheet, View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { User, ShieldAlert, FileText, Phone, Mail, Globe, Clock, CreditCard } from 'lucide-react';
import { useMemberProfile, usePayments } from '@pulsefit/api-client';
import { formatCurrency, formatDate } from '@pulsefit/utils';
import { i18n, LOCALE_LABELS } from '@pulsefit/i18n';

const translations = {
  en: {
    title: 'My Profile',
    sub: 'Your personal records & billing logs',
    precaution: 'Active Medical Precautions',
    invoices: 'Invoice Billing History',
    contact: 'Registered Contact Details',
    netPaid: 'Net Paid',
    tax: 'CGST 9% / SGST 9% Broken Down'
  },
  hi: {
    title: 'मेरी प्रोफ़ाइल',
    sub: 'आपके व्यक्तिगत रिकॉर्ड और बिलिंग लॉग',
    precaution: 'सक्रिय चिकित्सा सावधानियां',
    invoices: 'इनवॉइस बिलिंग इतिहास',
    contact: 'पंजीकृत संपर्क विवरण',
    netPaid: 'कुल भुगतान',
    tax: 'CGST 9% / SGST 9% विभाजित'
  },
  mr: {
    title: 'माझी प्रोफाइल',
    sub: 'तुमचे वैयक्तिक रेकॉर्ड आणि बिलिंग लॉग',
    precaution: 'सक्रिय वैद्यकीय खबरदारी',
    invoices: 'इनव्हॉइस बिलिंग इतिहास',
    contact: 'नोंदणीकृत संपर्क तपशील',
    netPaid: 'एकूण पेमेंट',
    tax: 'CGST 9% / SGST 9% विभाजित'
  },
  ur: {
    title: 'میری پروفائل',
    sub: 'آپ کے ذاتی ہیلتھ ریکارڈز اور بلنگ لاگز',
    precaution: 'طبی احتیاطی تدابیر',
    invoices: 'بلنگ کی تاریخ',
    contact: 'رجسٹرڈ تفصیلات',
    netPaid: 'کل ادائیگی',
    tax: 'ٹیکس تفصیل: CGST 9% + SGST 9%'
  }
};

interface ProfileScreenProps {
  locale: 'en' | 'hi' | 'mr' | 'ur';
}

export default function ProfileScreen({ locale }: ProfileScreenProps) {
  const t = translations[locale] ?? translations['en'];

  // ── Live API Hooks ──
  const { data: profile, isLoading: isProfileLoading } = useMemberProfile();
  const { data: paymentsList, isLoading: isPaymentsLoading } = usePayments();

  const isRtl = locale === 'ur';

  if (isProfileLoading || isPaymentsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#CCFF00" />
        <Text style={styles.loadingText}>Syncing billing records...</Text>
      </View>
    );
  }

  const p = profile ?? { first_name: 'Mohammed', last_name: 'Imran', phone: '9876543210', email: 'imran@gmail.com', preferred_language: 'ur', health_notes: 'L4-L5 herniation.' };
  const payments = paymentsList ?? [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      
      {/* ── HEADER TITLE ── */}
      <View style={[styles.headerSection, isRtl && styles.headerSectionRtl]}>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.titleText}>{t.title}</Text>
          <Text style={styles.subText}>{t.sub}</Text>
        </View>
        <View style={styles.badgeWrap}>
          <User size={20} color="#CCFF00" />
        </View>
      </View>

      {/* ── PERSONAL STATS CARD ── */}
      <View style={styles.profileCard}>
        <View style={styles.avatarWrap}>
          <Text style={styles.avatarText}>{p.first_name[0]}{p.last_name[0]}</Text>
        </View>
        <Text style={styles.profileName}>{p.first_name} {p.last_name}</Text>
        <Text style={styles.profileId}>ID: {p.id ? p.id.substring(0, 16) : 'MOCK_MEMBER_ID'}</Text>
      </View>

      {/* ── REGISTERED DETAILS ── */}
      <View style={styles.infoCard}>
        <Text style={[styles.cardTitle, isRtl && styles.cardTitleRtl]}>{t.contact}</Text>
        
        <View style={styles.infoList}>
          <View style={[styles.infoItem, isRtl && styles.infoItemRtl]}>
            <Phone size={14} color="#8B93A8" />
            <Text style={styles.infoValText}>{p.phone}</Text>
          </View>
          {p.email && (
            <View style={[styles.infoItem, isRtl && styles.infoItemRtl]}>
              <Mail size={14} color="#8B93A8" />
              <Text style={styles.infoValText}>{p.email}</Text>
            </View>
          )}
          <View style={[styles.infoItem, isRtl && styles.infoItemRtl]}>
            <Globe size={14} color="#8B93A8" />
            <Text style={styles.infoValText}>Dialect: {LOCALE_LABELS[p.preferred_language as any] ?? p.preferred_language}</Text>
          </View>
        </View>
      </View>

      {/* ── CLINICAL SPINAL WARNING PRECAUTIONS ── */}
      {p.health_notes && (
        <View style={styles.warningCard}>
          <View style={[styles.warningHeader, isRtl && styles.warningHeaderRtl]}>
            <ShieldAlert size={18} color="#F59E0B" />
            <Text style={styles.warningTitle}>{t.precaution}</Text>
          </View>
          <Text style={[styles.warningDesc, isRtl && styles.warningDescRtl]}>
            {p.health_notes}
          </Text>
        </View>
      )}

      {/* ── INVOICES BILLING HISTORY ── */}
      <View style={styles.billingSection}>
        <Text style={[styles.billingHeader, isRtl && styles.billingHeaderRtl]}>{t.invoices}</Text>
        
        <View style={styles.invoicesList}>
          {payments.map((invoice: any) => (
            <View key={invoice.id} style={styles.invoiceItemCard}>
              <View style={[styles.invoiceUpper, isRtl && styles.invoiceUpperRtl]}>
                <View style={[styles.invoiceLabelWrap, isRtl && styles.invoiceLabelWrapRtl]}>
                  <FileText size={16} color="#CCFF00" />
                  <Text style={styles.invoiceIdText}>Receipt: {invoice.id.substring(0, 10)}</Text>
                </View>
                <Text style={styles.statusBadge}>{invoice.status}</Text>
              </View>

              <View style={[styles.gstDetailsRow, isRtl && styles.gstDetailsRowRtl]}>
                <View style={styles.gstCol}>
                  <Text style={styles.gstLabel}>Base</Text>
                  <Text style={styles.gstVal}>{formatCurrency(invoice.taxable_subtotal)}</Text>
                </View>
                <View style={styles.gstCol}>
                  <Text style={styles.gstLabel}>CGST 9%</Text>
                  <Text style={styles.gstVal}>{formatCurrency(invoice.cgst_amount)}</Text>
                </View>
                <View style={styles.gstCol}>
                  <Text style={styles.gstLabel}>SGST 9%</Text>
                  <Text style={styles.gstVal}>{formatCurrency(invoice.sgst_amount)}</Text>
                </View>
              </View>

              <View style={[styles.invoiceLower, isRtl && styles.invoiceLowerRtl]}>
                <Text style={styles.dateLabelText}>{formatDate(invoice.created_at)}</Text>
                <View style={[styles.totalLabelWrap, isRtl && styles.totalLabelWrapRtl]}>
                  <Text style={styles.totalLabel}>{t.netPaid}:</Text>
                  <Text style={styles.totalValText}>{formatCurrency(invoice.amount)}</Text>
                </View>
              </View>
            </View>
          ))}

          {payments.length === 0 && (
            <View style={styles.emptyContainer}>
              <CreditCard size={28} color="#8B93A8" />
              <Text style={styles.emptyText}>No transaction records synced.</Text>
            </View>
          )}
        </View>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 20,
  },
  headerSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  headerSectionRtl: {
    flexDirection: 'row-reverse',
  },
  headerTitleWrap: {
    gap: 4,
  },
  titleText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F0F2F8',
  },
  subText: {
    fontSize: 12,
    color: '#8B93A8',
  },
  badgeWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  avatarWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(204, 255, 0, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#CCFF00',
    fontSize: 24,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  profileName: {
    color: '#F0F2F8',
    fontSize: 18,
    fontWeight: 'bold',
  },
  profileId: {
    color: '#8B93A8',
    fontSize: 10,
    fontFamily: 'monospace',
    textTransform: 'uppercase',
  },
  infoCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#CCFF00',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardTitleRtl: {
    textAlign: 'right',
  },
  infoList: {
    gap: 8,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoItemRtl: {
    flexDirection: 'row-reverse',
  },
  infoValText: {
    color: '#F0F2F8',
    fontSize: 12,
    fontWeight: '500',
  },
  warningCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.2)',
    borderRadius: 14,
    padding: 16,
    gap: 8,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warningHeaderRtl: {
    flexDirection: 'row-reverse',
  },
  warningTitle: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: 'bold',
  },
  warningDesc: {
    color: '#8B93A8',
    fontSize: 12,
    lineHeight: 16,
  },
  warningDescRtl: {
    writingDirection: 'rtl',
  },
  billingSection: {
    gap: 12,
  },
  billingHeader: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#CCFF00',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  billingHeaderRtl: {
    textAlign: 'right',
  },
  invoicesList: {
    gap: 12,
  },
  invoiceItemCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  invoiceUpper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceUpperRtl: {
    flexDirection: 'row-reverse',
  },
  invoiceLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  invoiceLabelWrapRtl: {
    flexDirection: 'row-reverse',
  },
  invoiceIdText: {
    color: '#F0F2F8',
    fontSize: 12,
    fontWeight: 'bold',
  },
  statusBadge: {
    color: '#22C55E',
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    fontSize: 9,
    fontWeight: 'bold',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 4,
    textTransform: 'uppercase',
  },
  gstDetailsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    paddingVertical: 8,
    gap: 8,
  },
  gstDetailsRowRtl: {
    flexDirection: 'row-reverse',
  },
  gstCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  gstLabel: {
    color: '#8B93A8',
    fontSize: 9,
    textTransform: 'uppercase',
  },
  gstVal: {
    color: '#F0F2F8',
    fontSize: 11,
    fontWeight: '500',
    fontFamily: 'monospace',
  },
  invoiceLower: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceLowerRtl: {
    flexDirection: 'row-reverse',
  },
  dateLabelText: {
    fontSize: 10,
    color: '#8B93A8',
    fontFamily: 'monospace',
  },
  totalLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  totalLabelWrapRtl: {
    flexDirection: 'row-reverse',
  },
  totalLabel: {
    fontSize: 11,
    color: '#8B93A8',
    fontWeight: '600',
  },
  totalValText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#CCFF00',
    fontFamily: 'monospace',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0B0F19',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#8B93A8',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    borderStyle: 'dashed',
    borderRadius: 14,
  },
  emptyText: {
    color: '#8B93A8',
    fontSize: 11,
  },
});

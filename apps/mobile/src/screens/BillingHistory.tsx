import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native';
import { COLORS, APP_CONFIG } from '@pulsefit/constants';

// ── Types ────────────────────────────────────────────────────────────────────

interface PaymentRecord {
  id: string;
  amount: number;
  currency: string;
  status: string;
  description: string | null;
  invoice_url: string | null;
  created_at: string;
  gst_amount: number | null;
  cgst_amount: number | null;
  sgst_amount: number | null;
}

interface PaymentResponse {
  items: PaymentRecord[];
  total: number;
  page: number;
  page_size: number;
}

interface BillingHistoryProps {
  locale?: string;
  memberId?: string;
  onNavigateBack?: () => void;
}

// ── API ──────────────────────────────────────────────────────────────────────

const API_BASE = 'http://localhost:8000';

async function fetchPayments(memberId: string, page: number): Promise<PaymentResponse> {
  const res = await fetch(
    `${API_BASE}/api/v1/payments?member_id=${memberId}&page=${page}&page_size=20`,
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatCurrency(amount: number): string {
  return `${APP_CONFIG.CURRENCY_SYMBOL}${amount.toLocaleString('en-IN')}`;
}

const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
  completed: { color: COLORS.STATE_SUCCESS, bg: 'rgba(34,197,94,0.12)', label: 'Paid' },
  pending: { color: COLORS.STATE_WARNING, bg: 'rgba(234,179,8,0.12)', label: 'Pending' },
  failed: { color: COLORS.STATE_ERROR, bg: 'rgba(239,68,68,0.12)', label: 'Failed' },
  refunded: { color: COLORS.STATE_INFO, bg: 'rgba(59,130,246,0.12)', label: 'Refunded' },
};

// ── Main Component ───────────────────────────────────────────────────────────

export default function BillingHistory({ locale = 'en', memberId, onNavigateBack }: BillingHistoryProps) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const effectiveMemberId = memberId || 'me';

  const loadPayments = useCallback(async (pageNum: number, append = false) => {
    try {
      if (!append) setLoading(true);
      else setLoadingMore(true);

      const data = await fetchPayments(effectiveMemberId, pageNum);
      
      if (append) {
        setPayments((prev) => [...prev, ...data.items]);
      } else {
        setPayments(data.items);
      }
      setHasMore(data.items.length === data.page_size);
      setError(null);
    } catch (err) {
      setError('Unable to load payment history. Please try again.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [effectiveMemberId]);

  useEffect(() => {
    loadPayments(1);
  }, [loadPayments]);

  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      loadPayments(nextPage, true);
    }
  };

  const pendingPayments = payments.filter((p) => p.status === 'pending');
  const totalDue = pendingPayments.reduce((sum, p) => sum + p.amount, 0);

  const handleRenew = () => {
    Alert.alert(
      'Renew Membership',
      'Choose your preferred membership plan:',
      [
        { text: 'Monthly — ₹1,500', onPress: () => Alert.alert('Redirecting to payment…') },
        { text: 'Quarterly — ₹4,000', onPress: () => Alert.alert('Redirecting to payment…') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleViewInvoice = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Unable to open invoice. Please try again.');
    });
  };

  // ── Render Payment Item ──
  const renderPaymentItem = ({ item }: { item: PaymentRecord }) => {
    const status = statusConfig[item.status] || statusConfig.pending!;

    return (
      <View
        style={styles.paymentCard}
        accessibilityLabel={`Payment of ${formatCurrency(item.amount)} for ${item.description || 'Gym Membership'} on ${formatDate(item.created_at)}, status ${status.label}`}
      >
        <View style={styles.paymentRow}>
          <View style={styles.paymentInfo}>
            <Text style={styles.paymentPlan}>
              {item.description || 'Gym Membership'}
            </Text>
            <Text style={styles.paymentDate}>{formatDate(item.created_at)}</Text>
          </View>
          <View style={styles.paymentRight}>
            <Text style={styles.paymentAmount}>{formatCurrency(item.amount)}</Text>
            <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: status.color }]} />
              <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
            </View>
          </View>
        </View>

        {/* GST Breakdown */}
        {item.gst_amount != null && item.gst_amount > 0 && (
          <View style={styles.gstRow}>
            <Text style={styles.gstText}>
              GST: {formatCurrency(item.gst_amount)} (CGST: {formatCurrency(item.cgst_amount || 0)} + SGST: {formatCurrency(item.sgst_amount || 0)})
            </Text>
          </View>
        )}

        {/* View Invoice */}
        {item.invoice_url && (
          <TouchableOpacity
            onPress={() => handleViewInvoice(item.invoice_url!)}
            style={styles.invoiceButton}
            accessibilityLabel="View invoice PDF"
            accessibilityRole="link"
          >
            <Text style={styles.invoiceButtonText}>View Invoice →</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // ── Loading State ──
  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.headerSection}>
          <Text style={styles.title}>Billing & Payments</Text>
        </View>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={COLORS.ACCENT_VOLT} />
          <Text style={styles.loadingText}>Fetching your payment history…</Text>
        </View>
      </View>
    );
  }

  // ── Error State ──
  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.headerSection}>
          <Text style={styles.title}>Billing & Payments</Text>
        </View>
        <View style={styles.centerContent}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={() => loadPayments(1)}
            style={styles.retryButton}
            accessibilityLabel="Retry loading payments"
            accessibilityRole="button"
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Due Amount Banner */}
      {totalDue > 0 && (
        <View style={styles.dueBanner}>
          <View>
            <Text style={styles.dueAmount}>{formatCurrency(totalDue)} Due</Text>
            <Text style={styles.dueLabel}>Outstanding payment pending</Text>
          </View>
          <TouchableOpacity
            onPress={handleRenew}
            style={styles.payNowButton}
            accessibilityLabel={`Pay due amount of ${formatCurrency(totalDue)}`}
            accessibilityRole="button"
          >
            <Text style={styles.payNowText}>Pay Now</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Payment List */}
      <FlatList
        data={payments}
        keyExtractor={(item) => item.id}
        renderItem={renderPaymentItem}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        ListHeaderComponent={
          <View style={styles.headerSection}>
            <Text style={styles.title}>Billing & Payments</Text>
            <Text style={styles.subtitle}>{payments.length} transaction{payments.length !== 1 ? 's' : ''}</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📄</Text>
            <Text style={styles.emptyTitle}>No payment records</Text>
            <Text style={styles.emptySubtitle}>Your payment history will appear here once you make your first transaction.</Text>
          </View>
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator size="small" color={COLORS.ACCENT_VOLT} />
            </View>
          ) : null
        }
      />

      {/* Renew CTA */}
      <View style={styles.renewSection}>
        <TouchableOpacity
          onPress={handleRenew}
          style={styles.renewButton}
          accessibilityLabel="Renew membership"
          accessibilityRole="button"
          activeOpacity={0.85}
        >
          <Text style={styles.renewButtonText}>Renew Membership</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.BG_PRIMARY,
  },
  headerSection: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  title: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 13,
    marginTop: 4,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  loadingText: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 14,
    marginTop: 16,
  },
  errorIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  errorText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.ACCENT_VOLT,
  },
  retryButtonText: {
    color: COLORS.ACCENT_VOLT,
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: 100,
  },
  dueBanner: {
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(239,68,68,0.2)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  dueAmount: {
    color: COLORS.STATE_ERROR,
    fontSize: 18,
    fontWeight: '700',
  },
  dueLabel: {
    color: 'rgba(239,68,68,0.7)',
    fontSize: 12,
    marginTop: 2,
  },
  payNowButton: {
    backgroundColor: COLORS.STATE_ERROR,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  payNowText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  paymentCard: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  paymentInfo: {
    flex: 1,
    marginRight: 12,
  },
  paymentPlan: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 15,
    fontWeight: '600',
  },
  paymentDate: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 12,
    marginTop: 4,
  },
  paymentRight: {
    alignItems: 'flex-end',
  },
  paymentAmount: {
    color: COLORS.ACCENT_VOLT,
    fontSize: 16,
    fontWeight: '700',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: 6,
    gap: 5,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  gstRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(240,242,248,0.06)',
  },
  gstText: {
    color: COLORS.TEXT_MUTED,
    fontSize: 11,
  },
  invoiceButton: {
    marginTop: 10,
  },
  invoiceButtonText: {
    color: COLORS.ACCENT_CYAN,
    fontSize: 13,
    fontWeight: '600',
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.BG_ELEVATED,
    marginHorizontal: 20,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtitle: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  footerLoader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  renewSection: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.BG_SECONDARY,
    borderTopWidth: 1,
    borderTopColor: 'rgba(240,242,248,0.06)',
  },
  renewButton: {
    backgroundColor: COLORS.ACCENT_VOLT,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  renewButtonText: {
    color: COLORS.BG_PRIMARY,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

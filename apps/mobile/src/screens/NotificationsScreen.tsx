import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  SectionList,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { COLORS } from '@pulsefit/constants';

// ── Types ────────────────────────────────────────────────────────────────────

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
  action_url: string | null;
}

interface NotificationSection {
  title: string;
  data: NotificationItem[];
}

interface NotificationsScreenProps {
  locale?: string;
  memberId?: string;
  onNavigateBack?: () => void;
}

// ── API ──────────────────────────────────────────────────────────────────────

const API_BASE = 'http://localhost:8000';

async function fetchNotifications(): Promise<{ items: NotificationItem[]; total: number }> {
  const res = await fetch(`${API_BASE}/api/v1/notifications`, {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

async function markNotificationRead(id: string): Promise<void> {
  await fetch(`${API_BASE}/api/v1/notifications/${id}/read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
}

async function markAllRead(): Promise<void> {
  await fetch(`${API_BASE}/api/v1/notifications/read-all`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const typeIcons: Record<string, string> = {
  payment_due: '💳',
  class_reminder: '📅',
  attendance_drop: '🏋️',
  renewal: '🔄',
  system: '🔔',
};

function getRelativeTime(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function groupByDate(items: NotificationItem[]): NotificationSection[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const weekAgo = new Date(today.getTime() - 7 * 86400000);

  const groups: Record<string, NotificationItem[]> = {
    Today: [],
    Yesterday: [],
    'Earlier This Week': [],
    Older: [],
  };

  items.forEach((item) => {
    const itemDate = new Date(item.created_at);
    if (itemDate >= today) {
      groups['Today']!.push(item);
    } else if (itemDate >= yesterday) {
      groups['Yesterday']!.push(item);
    } else if (itemDate >= weekAgo) {
      groups['Earlier This Week']!.push(item);
    } else {
      groups['Older']!.push(item);
    }
  });

  return Object.entries(groups)
    .filter(([_, items]) => items.length > 0)
    .map(([title, data]) => ({ title, data }));
}

// ── Animated Empty Bell Component ────────────────────────────────────────────

function AnimatedBell() {
  const bobAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, { toValue: -6, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(bobAnim, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [bobAnim]);

  return (
    <Animated.Text style={[styles.emptyIcon, { transform: [{ translateY: bobAnim }] }]}>
      🔔
    </Animated.Text>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────

export default function NotificationsScreen({ locale = 'en', memberId, onNavigateBack }: NotificationsScreenProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchNotifications();
      setNotifications(data.items || []);
      setError(null);
    } catch (err) {
      setError('Unable to load notifications. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch {
      // Silently fail — not critical
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Silently fail
    }
  };

  const handleNotificationPress = (item: NotificationItem) => {
    if (!item.is_read) {
      handleMarkRead(item.id);
    }
    // In a full implementation, navigate to relevant screen based on item.action_url
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const sections = groupByDate(notifications);

  // ── Loading State ──
  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Notifications</Text>
        </View>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={COLORS.ACCENT_VOLT} />
          <Text style={styles.loadingText}>Loading notifications…</Text>
        </View>
      </View>
    );
  }

  // ── Error State ──
  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Notifications</Text>
        </View>
        <View style={styles.centerContent}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>⚠️</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={loadNotifications}
            style={styles.retryButton}
            accessibilityLabel="Retry loading notifications"
            accessibilityRole="button"
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Render Notification Item ──
  const renderItem = ({ item }: { item: NotificationItem }) => {
    const icon = typeIcons[item.type] || typeIcons.system!;

    return (
      <TouchableOpacity
        onPress={() => handleNotificationPress(item)}
        onLongPress={() => {
          if (!item.is_read) handleMarkRead(item.id);
        }}
        style={[styles.notificationRow, !item.is_read && styles.notificationUnread]}
        activeOpacity={0.7}
        accessibilityLabel={`${item.is_read ? '' : 'Unread '}notification: ${item.title}. ${item.body}`}
        accessibilityRole="button"
      >
        {/* Unread Indicator */}
        {!item.is_read && <View style={styles.unreadDot} />}

        {/* Icon */}
        <Text style={styles.typeIcon}>{icon}</Text>

        {/* Content */}
        <View style={styles.notificationContent}>
          <View style={styles.notificationHeader}>
            <Text
              style={[styles.notificationTitle, !item.is_read && styles.notificationTitleUnread]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            <Text style={styles.notificationTime}>{getRelativeTime(item.created_at)}</Text>
          </View>
          <Text
            style={[styles.notificationBody, item.is_read && styles.notificationBodyRead]}
            numberOfLines={2}
          >
            {item.body}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSectionHeader = ({ section }: { section: NotificationSection }) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{section.title}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <Text style={styles.headerSubtitle}>{unreadCount} unread</Text>
          )}
        </View>
        {unreadCount > 0 && (
          <TouchableOpacity
            onPress={handleMarkAllRead}
            style={styles.markAllButton}
            accessibilityLabel="Mark all notifications as read"
            accessibilityRole="button"
          >
            <Text style={styles.markAllText}>Mark All Read</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Notifications List */}
      {sections.length === 0 ? (
        <View style={styles.emptyState}>
          <AnimatedBell />
          <Text style={styles.emptyTitle}>You're all caught up!</Text>
          <Text style={styles.emptySubtitle}>No new notifications. Check back later.</Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled={false}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.BG_PRIMARY,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(240,242,248,0.06)',
  },
  headerTitle: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 22,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: COLORS.ACCENT_VOLT,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  markAllButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(204,255,0,0.3)',
    backgroundColor: 'rgba(204,255,0,0.04)',
  },
  markAllText: {
    color: COLORS.ACCENT_VOLT,
    fontSize: 12,
    fontWeight: '600',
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
    paddingBottom: 40,
  },
  sectionHeader: {
    backgroundColor: COLORS.BG_SECONDARY,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(240,242,248,0.06)',
  },
  sectionTitle: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  notificationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 14,
    position: 'relative',
  },
  notificationUnread: {
    backgroundColor: 'rgba(204,255,0,0.02)',
  },
  unreadDot: {
    position: 'absolute',
    left: 8,
    top: 22,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.ACCENT_VOLT,
  },
  typeIcon: {
    fontSize: 22,
    marginRight: 12,
    marginTop: 2,
  },
  notificationContent: {
    flex: 1,
  },
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  notificationTitle: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  notificationTitleUnread: {
    fontWeight: '700',
  },
  notificationTime: {
    color: COLORS.TEXT_MUTED,
    fontSize: 11,
  },
  notificationBody: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 13,
    lineHeight: 18,
  },
  notificationBodyRead: {
    color: COLORS.TEXT_MUTED,
  },
  separator: {
    height: 1,
    backgroundColor: 'rgba(240,242,248,0.04)',
    marginLeft: 56,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 56,
    marginBottom: 20,
  },
  emptyTitle: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptySubtitle: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});

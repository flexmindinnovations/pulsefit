import React, { useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Linking,
  Alert,
} from 'react-native';
import { apiClient } from '@pulsefit/api-client';
import { useQuery } from '@tanstack/react-query';
import { formatDate } from '@pulsefit/utils';

// ── Color constants ─────────────────────────────────────────────────────────
const C = {
  BG_PRIMARY: '#0B0F19',
  BG_SECONDARY: '#121824',
  BG_ELEVATED: '#1E2640',
  ACCENT_VOLT: '#CCFF00',
  ACCENT_CYAN: '#00E5FF',
  STATE_SUCCESS: '#22C55E',
  STATE_ERROR: '#EF4444',
  STATE_WARNING: '#EAB308',
  TEXT_PRIMARY: '#F0F2F8',
  TEXT_SECONDARY: '#8B93A8',
  BORDER_SUBTLE: 'rgba(240, 242, 248, 0.06)',
  BORDER_DEFAULT: 'rgba(240, 242, 248, 0.12)',
} as const;

// ── Types ────────────────────────────────────────────────────────────────────
interface Trainer {
  id: string;
  first_name: string;
  last_name: string;
  photo_url?: string;
  specializations?: string[];
  bio?: string;
  phone?: string;
  email?: string;
}

interface TrainingSession {
  id: string;
  scheduled_at: string;
  session_type: string;
  duration_minutes?: number;
  notes?: string;
  status: string;
}

interface TrainerAssignment {
  trainer: Trainer;
  assigned_at: string;
  next_session?: TrainingSession;
}

// ── Hooks ────────────────────────────────────────────────────────────────────
function useTrainerAssignment() {
  return useQuery<TrainerAssignment | null>({
    queryKey: ['trainer', 'assignment'],
    queryFn: async () => {
      try {
        const { data } = await apiClient.get('/members/me/trainer-assignments');
        return data;
      } catch {
        return null;
      }
    },
  });
}

function useTrainerSessions(trainerId: string | undefined) {
  return useQuery<TrainingSession[]>({
    queryKey: ['trainer', 'sessions', trainerId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/trainers/${trainerId}/sessions`);
      return Array.isArray(data) ? data : data?.sessions ?? [];
    },
    enabled: !!trainerId,
  });
}

// ── Skeleton ─────────────────────────────────────────────────────────────────
function SkeletonBlock({ height = 80, style }: { height?: number; style?: object }) {
  const anim = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ]),
    ).start();
  }, [anim]);
  return (
    <Animated.View
      style={[{ height, backgroundColor: C.BG_ELEVATED, borderRadius: 12, opacity: anim }, style]}
    />
  );
}

// ── Avatar ───────────────────────────────────────────────────────────────────
function TrainerAvatar({ trainer }: { trainer: Trainer }) {
  const initials = `${trainer.first_name?.[0] ?? ''}${trainer.last_name?.[0] ?? ''}`.toUpperCase();
  return (
    <View style={styles.avatarContainer}>
      <Text style={styles.avatarInitials}>{initials}</Text>
    </View>
  );
}

// ── Session History Card ──────────────────────────────────────────────────────
function SessionCard({ session }: { session: TrainingSession }) {
  const date = formatDate(session.scheduled_at);
  const isUpcoming = new Date(session.scheduled_at) > new Date();
  const statusColor =
    session.status === 'completed'
      ? C.STATE_SUCCESS
      : session.status === 'cancelled'
      ? C.STATE_ERROR
      : C.ACCENT_CYAN;

  return (
    <View style={styles.sessionCard}>
      <View style={styles.sessionRow}>
        <View style={styles.sessionDateBadge}>
          <Text style={styles.sessionDateText}>{date}</Text>
        </View>
        <View style={[styles.sessionStatusBadge, { backgroundColor: `${statusColor}15` }]}>
          <Text style={[styles.sessionStatusText, { color: statusColor }]}>
            {session.status.toUpperCase()}
          </Text>
        </View>
      </View>
      <Text style={styles.sessionType}>{session.session_type}</Text>
      {session.duration_minutes ? (
        <Text style={styles.sessionDuration}>⏱ {session.duration_minutes} min</Text>
      ) : null}
      {session.notes ? (
        <Text style={styles.sessionNotes} numberOfLines={2}>
          {session.notes}
        </Text>
      ) : null}
    </View>
  );
}

// ── Main Screen ──────────────────────────────────────────────────────────────
interface MyTrainerProps {
  locale?: string;
}

export default function MyTrainer(_props: MyTrainerProps) {
  const { data: assignment, isLoading, isError } = useTrainerAssignment();
  const trainer = assignment?.trainer;
  const nextSession = assignment?.next_session;

  const {
    data: sessions,
    isLoading: sessionsLoading,
  } = useTrainerSessions(trainer?.id);

  const handleWhatsApp = () => {
    if (!trainer?.phone) {
      Alert.alert('No Phone', 'Trainer phone number not available.');
      return;
    }
    const phone = trainer.phone.replace(/\D/g, '');
    Linking.openURL(`whatsapp://send?phone=${phone}`).catch(() => {
      Alert.alert('WhatsApp Not Found', 'Please install WhatsApp to message your trainer.');
    });
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={C.ACCENT_VOLT} />
        <Text style={styles.loadingText}>Loading trainer profile...</Text>
      </View>
    );
  }

  if (isError || !assignment || !trainer) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        <View style={styles.screenHeader}>
          <Text style={styles.screenTitle}>My Trainer</Text>
        </View>
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🏋️</Text>
          <Text style={styles.emptyTitle}>No Trainer Assigned</Text>
          <Text style={styles.emptySubtext}>
            No trainer has been assigned to you yet. Contact the gym reception to get matched with a trainer.
          </Text>
        </View>
      </ScrollView>
    );
  }

  const pastSessions = sessions?.filter(
    (s) => new Date(s.scheduled_at) <= new Date()
  ) ?? [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* ── Header ── */}
      <View style={styles.screenHeader}>
        <Text style={styles.screenTitle}>My Trainer</Text>
        <Text style={styles.screenSub}>Your personal training partner</Text>
      </View>

      {/* ── Trainer Profile Card ── */}
      <View style={styles.profileCard}>
        <TrainerAvatar trainer={trainer} />
        <Text style={styles.trainerName}>{trainer.first_name} {trainer.last_name}</Text>

        {/* Specializations */}
        {trainer.specializations && trainer.specializations.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.specializationsScroll}
            contentContainerStyle={styles.specializationsContent}
          >
            {trainer.specializations.map((spec, i) => (
              <View key={i} style={styles.specChip}>
                <Text style={styles.specChipText}>{spec}</Text>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Bio */}
        {trainer.bio ? (
          <Text style={styles.trainerBio}>{trainer.bio}</Text>
        ) : null}

        {/* WhatsApp Button */}
        <TouchableOpacity
          onPress={handleWhatsApp}
          activeOpacity={0.85}
          accessibilityLabel="Message trainer on WhatsApp"
          accessibilityRole="button"
          style={styles.whatsappButton}
        >
          <Text style={styles.whatsappIcon}>💬</Text>
          <Text style={styles.whatsappText}>Message on WhatsApp</Text>
        </TouchableOpacity>
      </View>

      {/* ── Next Session Card ── */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Next Scheduled Session</Text>
        {nextSession ? (
          <View style={styles.nextSessionContent}>
            <Text style={styles.nextSessionDate}>{formatDate(nextSession.scheduled_at)}</Text>
            <Text style={styles.nextSessionType}>{nextSession.session_type}</Text>
            {nextSession.duration_minutes ? (
              <Text style={styles.nextSessionDuration}>
                ⏱ {nextSession.duration_minutes} minutes
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.emptyInline}>
            <Text style={styles.emptyInlineText}>📅 No upcoming sessions scheduled</Text>
          </View>
        )}
      </View>

      {/* ── Session History ── */}
      <View style={styles.historySection}>
        <Text style={styles.sectionTitle}>Past Sessions</Text>
        {sessionsLoading ? (
          <View style={styles.skeletonGap}>
            <SkeletonBlock height={80} />
            <SkeletonBlock height={80} />
          </View>
        ) : pastSessions.length === 0 ? (
          <View style={styles.emptyInline}>
            <Text style={styles.emptyInlineText}>No past sessions yet</Text>
          </View>
        ) : (
          pastSessions.map((s) => <SessionCard key={s.id} session={s} />)
        )}
      </View>
    </ScrollView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.BG_PRIMARY,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: C.BG_PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: C.TEXT_SECONDARY,
    fontSize: 13,
    fontFamily: 'monospace',
  },
  screenHeader: {
    paddingVertical: 4,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: C.TEXT_PRIMARY,
  },
  screenSub: {
    fontSize: 12,
    color: C.TEXT_SECONDARY,
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    fontSize: 40,
  },
  emptyTitle: {
    color: C.TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptySubtext: {
    color: C.TEXT_SECONDARY,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  profileCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(204,255,0,0.1)',
    borderWidth: 2,
    borderColor: 'rgba(204,255,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: C.ACCENT_VOLT,
    fontSize: 28,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  trainerName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: C.TEXT_PRIMARY,
  },
  specializationsScroll: {
    flexGrow: 0,
  },
  specializationsContent: {
    gap: 8,
    paddingHorizontal: 4,
  },
  specChip: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: C.BG_ELEVATED,
    borderWidth: 1,
    borderColor: 'rgba(204,255,0,0.25)',
  },
  specChipText: {
    fontSize: 11,
    color: C.ACCENT_VOLT,
    fontWeight: '600',
  },
  trainerBio: {
    fontSize: 13,
    color: C.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 20,
  },
  whatsappButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(37,211,102,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(37,211,102,0.3)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 4,
  },
  whatsappIcon: {
    fontSize: 18,
  },
  whatsappText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#25D366',
  },
  sectionCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: C.ACCENT_VOLT,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  nextSessionContent: {
    gap: 6,
  },
  nextSessionDate: {
    fontSize: 16,
    fontWeight: 'bold',
    color: C.TEXT_PRIMARY,
    fontFamily: 'monospace',
  },
  nextSessionType: {
    fontSize: 14,
    color: C.ACCENT_CYAN,
    fontWeight: '600',
  },
  nextSessionDuration: {
    fontSize: 12,
    color: C.TEXT_SECONDARY,
  },
  emptyInline: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  emptyInlineText: {
    color: C.TEXT_SECONDARY,
    fontSize: 13,
  },
  historySection: {
    gap: 10,
  },
  skeletonGap: {
    gap: 10,
  },
  sessionCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 12,
    padding: 14,
    gap: 6,
  },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sessionDateBadge: {
    backgroundColor: C.BG_ELEVATED,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  sessionDateText: {
    fontSize: 10,
    color: C.TEXT_SECONDARY,
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  sessionStatusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  sessionStatusText: {
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  sessionType: {
    fontSize: 14,
    fontWeight: 'bold',
    color: C.TEXT_PRIMARY,
  },
  sessionDuration: {
    fontSize: 11,
    color: C.TEXT_SECONDARY,
  },
  sessionNotes: {
    fontSize: 11,
    color: C.TEXT_SECONDARY,
    lineHeight: 16,
    fontStyle: 'italic',
  },
});

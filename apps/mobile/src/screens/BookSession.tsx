import React, { useState } from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Calendar, Users, Clock, Award, ShieldCheck, Dumbbell } from 'lucide-react';
import { 
  useClassSchedules, 
  useBookClassSlot, 
  useCancelClassSlot 
} from '@pulsefit/api-client';

const translations = {
  en: {
    title: 'Book a Session',
    sub: 'Reserve physical center slots',
    slotsLeft: 'Only {slots} slots left!',
    booked: '✓ Slots Booked',
    bookBtn: 'Book Workout Slot',
    cancelBtn: 'Cancel Slot Booking',
    noClasses: 'No classes scheduled on this date.',
    trainer: 'Trainer: {name}',
    capacityFull: 'Session Fully Booked'
  },
  hi: {
    title: 'सत्र बुक करें',
    sub: 'शारीरिक केंद्र पर स्लॉट आरक्षित करें',
    slotsLeft: 'केवल {slots} स्लॉट शेष!',
    booked: '✓ स्लॉट बुक हो गया',
    bookBtn: 'वर्कआउट स्लॉट बुक करें',
    cancelBtn: 'बुक किया गया स्लॉट रद्द करें',
    noClasses: 'इस तारीख को कोई क्लास निर्धारित नहीं है।',
    trainer: 'ट्रेनर: {name}',
    capacityFull: 'सत्र पूर्णतः बुक हो गया'
  },
  mr: {
    title: 'सत्र बुक करा',
    sub: 'शारीरिक केंद्रावर स्लॉट आरक्षित करा',
    slotsLeft: 'केवळ {slots} स्लॉट शिल्लक!',
    booked: '✓ स्लॉट बुक झाला',
    bookBtn: 'वर्कआउट स्लॉट बुक करा',
    cancelBtn: 'बुक केलेला स्लॉट रद्द करा',
    noClasses: 'या तारखेला कोणतेही क्लास शेड्यूल केलेले नाहीत।',
    trainer: 'ट्रेनर: {name}',
    capacityFull: 'सत्र पूर्णतः बुक झाले'
  },
  ur: {
    title: 'سیشن بک کریں',
    sub: 'جم سینٹر پر اپنی نشست بک کریں',
    slotsLeft: 'صرف {slots} نشستیں باقی ہیں!',
    booked: '✓ نشست بک ہو گئی',
    bookBtn: 'نشست بک کریں',
    cancelBtn: 'نشست منسوخ کریں',
    noClasses: 'اس تاریخ پر کوئی کلاس سکیجول نہیں ہے۔',
    trainer: 'ٹرینر: {name}',
    capacityFull: 'کلاس مکمل بک ہو چکی ہے'
  }
};

const calendarDates = [
  { dayName: 'Mon', dateNum: '18', dateStr: '2026-05-18' },
  { dayName: 'Tue', dateNum: '19', dateStr: '2026-05-19' },
  { dayName: 'Wed', dateNum: '20', dateStr: '2026-05-20' },
  { dayName: 'Thu', dateNum: '21', dateStr: '2026-05-21' },
  { dayName: 'Fri', dateNum: '22', dateStr: '2026-05-22' },
  { dayName: 'Sat', dateNum: '23', dateStr: '2026-05-23' }, // Today
  { dayName: 'Sun', dateNum: '24', dateStr: '2026-05-24' }
];

interface BookSessionProps {
  locale: 'en' | 'hi' | 'mr' | 'ur';
}

export default function BookSession({ locale }: BookSessionProps) {
  const t = translations[locale] ?? translations['en'];
  const [selectedDate, setSelectedDate] = useState('2026-05-23');

  // ── Live API Hooks ──
  const { data: classesList, isLoading, refetch } = useClassSchedules({ date: selectedDate });
  const bookSlotMutation = useBookClassSlot();
  const cancelSlotMutation = useCancelClassSlot();

  const handleBook = (classId: string) => {
    bookSlotMutation.mutate(classId, {
      onSuccess: () => refetch()
    });
  };

  const handleCancel = (classId: string) => {
    cancelSlotMutation.mutate(classId, {
      onSuccess: () => refetch()
    });
  };

  const isRtl = locale === 'ur';
  const classes = classesList ?? [];

  return (
    <View style={styles.container}>
      
      {/* ── HEADER TITLE ── */}
      <View style={[styles.headerSection, isRtl && styles.headerSectionRtl]}>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.titleText}>{t.title}</Text>
          <Text style={styles.subText}>{t.sub}</Text>
        </View>
        <View style={styles.badgeWrap}>
          <Calendar size={20} color="#CCFF00" />
        </View>
      </View>

      {/* ── CALENDAR DATE STRIP ── */}
      <View style={styles.calendarContainer}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={[styles.calendarScroll, isRtl && styles.calendarScrollRtl]}
        >
          {calendarDates.map((d, index) => {
            const isActive = selectedDate === d.dateStr;
            return (
              <TouchableOpacity 
                key={index}
                activeOpacity={0.7}
                onPress={() => setSelectedDate(d.dateStr)}
                style={[styles.calendarDay, isActive && styles.calendarDayActive]}
              >
                <Text style={[styles.dayNameText, isActive && styles.dayNameActive]}>
                  {d.dayName}
                </Text>
                <Text style={[styles.dateText, isActive && styles.dateActive]}>
                  {d.dateNum}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── GROUP SESSIONS SCHEDULE FEED ── */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#CCFF00" />
          <Text style={styles.loadingText}>Fetching available class slots...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {classes.map((c: any) => {
            // Check if member already booked this slot locally/live
            const bookingCount = c.bookings ? c.bookings.length : 0;
            const slotsLeft = c.max_capacity - bookingCount;
            const isFull = slotsLeft <= 0;
            const userIsBooked = (c.user_booked ?? false); // Provided by API check-in logic

            return (
              <View 
                key={c.id}
                style={[
                  styles.classCard, 
                  userIsBooked && styles.classCardBooked,
                  isFull && !userIsBooked && styles.classCardFull
                ]}
              >
                <View style={[styles.cardHeader, isRtl && styles.cardHeaderRtl]}>
                  <View style={[styles.classBadgeText, isRtl && styles.classBadgeTextRtl]}>
                    <Dumbbell size={16} color={userIsBooked ? '#8B93A8' : '#CCFF00'} />
                    <Text style={styles.classNameText}>{c.name}</Text>
                  </View>
                  
                  {userIsBooked && (
                    <View style={styles.bookedBadge}>
                      <Text style={styles.bookedBadgeText}>{t.booked}</Text>
                    </View>
                  )}
                </View>

                {/* Trainer and timing details */}
                <View style={[styles.metaContainer, isRtl && styles.metaContainerRtl]}>
                  <View style={[styles.metaItem, isRtl && styles.metaItemRtl]}>
                    <Clock size={12} color="#8B93A8" />
                    <Text style={styles.metaValText}>{c.start_time} ({c.duration_minutes} Mins)</Text>
                  </View>
                  <View style={[styles.metaItem, isRtl && styles.metaItemRtl]}>
                    <Users size={12} color="#8B93A8" />
                    <Text style={styles.metaValText}>{t.trainer.replace('{name}', c.trainer_name)}</Text>
                  </View>
                </View>

                {/* Booking trigger action panel */}
                <View style={[styles.actionRow, isRtl && styles.actionRowRtl]}>
                  {userIsBooked ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => handleCancel(c.id)}
                      style={styles.cancelButton}
                    >
                      <Text style={styles.cancelButtonText}>{t.cancelBtn}</Text>
                    </TouchableOpacity>
                  ) : isFull ? (
                    <View style={styles.fullBadge}>
                      <Text style={styles.fullBadgeText}>{t.capacityFull}</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => handleBook(c.id)}
                      style={styles.bookButton}
                    >
                      <Text style={styles.bookButtonText}>{t.bookBtn}</Text>
                    </TouchableOpacity>
                  )}

                  {/* Slot warning counts */}
                  {!userIsBooked && !isFull && (
                    <Text style={styles.slotsWarning}>
                      {t.slotsLeft.replace('{slots}', String(slotsLeft))}
                    </Text>
                  )}
                </View>

              </View>
            );
          })}

          {classes.length === 0 && (
            <View style={styles.emptyContainer}>
              <Award size={32} color="#8B93A8" />
              <Text style={styles.emptyText}>{t.noClasses}</Text>
            </View>
          )}

        </ScrollView>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
    padding: 16,
  },
  headerSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 16,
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
  calendarContainer: {
    marginBottom: 20,
  },
  calendarScroll: {
    gap: 8,
  },
  calendarScrollRtl: {
    flexDirection: 'row-reverse',
  },
  calendarDay: {
    width: 48,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginRight: 8,
  },
  calendarDayActive: {
    backgroundColor: 'rgba(204, 255, 0, 0.06)',
    borderColor: '#CCFF00',
  },
  dayNameText: {
    fontSize: 10,
    color: '#8B93A8',
    fontWeight: '500',
  },
  dayNameActive: {
    color: '#CCFF00',
    fontWeight: 'bold',
  },
  dateText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#F0F2F8',
    fontFamily: 'monospace',
  },
  dateActive: {
    color: '#CCFF00',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#8B93A8',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  scrollContent: {
    gap: 16,
    paddingBottom: 40,
  },
  classCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  classCardBooked: {
    borderColor: 'rgba(34, 197, 94, 0.2)',
    backgroundColor: 'rgba(34, 197, 94, 0.02)',
  },
  classCardFull: {
    opacity: 0.6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderRtl: {
    flexDirection: 'row-reverse',
  },
  classBadgeText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  classBadgeTextRtl: {
    flexDirection: 'row-reverse',
  },
  classNameText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#F0F2F8',
  },
  bookedBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  bookedBadgeText: {
    color: '#22C55E',
    fontSize: 10,
    fontWeight: 'bold',
  },
  metaContainer: {
    flexDirection: 'row',
    gap: 16,
  },
  metaContainerRtl: {
    flexDirection: 'row-reverse',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaItemRtl: {
    flexDirection: 'row-reverse',
  },
  metaValText: {
    fontSize: 11,
    color: '#8B93A8',
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    paddingTop: 12,
  },
  actionRowRtl: {
    flexDirection: 'row-reverse',
  },
  bookButton: {
    backgroundColor: '#CCFF00',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  bookButtonText: {
    color: '#0B0F19',
    fontWeight: 'bold',
    fontSize: 12,
  },
  cancelButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  cancelButtonText: {
    color: '#EF4444',
    fontWeight: 'bold',
    fontSize: 12,
  },
  fullBadge: {
    backgroundColor: '#1E2640',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  fullBadgeText: {
    color: '#8B93A8',
    fontWeight: 'bold',
    fontSize: 12,
  },
  slotsWarning: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#CCFF00',
    fontFamily: 'monospace',
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    borderStyle: 'dashed',
    borderRadius: 14,
    marginTop: 20,
  },
  emptyText: {
    color: '#8B93A8',
    fontSize: 12,
    textAlign: 'center',
  },
});

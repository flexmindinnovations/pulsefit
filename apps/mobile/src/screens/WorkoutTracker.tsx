import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Dumbbell, CheckSquare, PlayCircle, Info, Award, AlertTriangle, Apple } from 'lucide-react';
import { 
  useWorkoutPlan, 
  useDietPlan, 
  useMemberProfile 
} from '@pulsefit/api-client';

const translations = {
  en: {
    title: 'Workout & Nutrition',
    sub: 'Your hyper-personalized live logs',
    weeklyCalendar: 'Weekly Schedule',
    formDemoBtn: 'Animate Form',
    setsLabel: 'Sets',
    repsLabel: 'Reps',
    weightLabel: 'Weight',
    formHint: 'Watch exercise demo to maintain proper form and prevent injuries.',
    congrats: 'Workout Complete! Great job!',
    precaution: 'Clinical Precaution active',
    workoutTab: 'Workout Plan',
    dietTab: 'Nutrition Plan',
    calorieTarget: 'Daily Calorie Target',
    carbs: 'Carbs',
    protein: 'Protein',
    fat: 'Fat'
  },
  hi: {
    title: 'वर्कआउट और पोषण',
    sub: 'आपके व्यक्तिगत लाइव लॉग',
    weeklyCalendar: 'साप्ताहिक शेड्यूल',
    formDemoBtn: 'फॉर्म का एनीमेशन देखें',
    setsLabel: 'सेट',
    repsLabel: 'रैप्स',
    weightLabel: 'वजन',
    formHint: 'उचित फॉर्म बनाए रखने और चोटों से बचने के लिए व्यायाम डेमो देखें।',
    congrats: 'वर्कआउट पूरा हुआ! बहुत बढ़िया!',
    precaution: 'चिकित्सीय सावधानी सक्रिय',
    workoutTab: 'वर्कआउट योजना',
    dietTab: 'पोषण योजना',
    calorieTarget: 'दैनिक कैलोरी लक्ष्य',
    carbs: 'कार्ब्स',
    protein: 'प्रोटीन',
    fat: 'वसा'
  },
  mr: {
    title: 'वर्कआउट आणि पोषण',
    sub: 'तुमचे वैयक्तिकृत लाइव्ह लॉग',
    weeklyCalendar: 'साप्ताहिक वेळापत्रक',
    formDemoBtn: 'फॉर्मचे अ‍ॅनिमेशन',
    setsLabel: 'सेट',
    repsLabel: 'रॅप्स',
    weightLabel: 'वजन',
    formHint: 'योग्य फॉर्म राखण्यासाठी आणि दुखापती टाळण्यासाठी व्यायाम डेमो पहा.',
    congrats: 'वर्कआउट पूर्ण झाले! खूप छान!',
    precaution: 'वैद्यकीय खबरदारी सक्रिय',
    workoutTab: 'वर्कआउट योजना',
    dietTab: 'पोषण योजना',
    calorieTarget: 'दैनिक कॅलरी लक्ष्य',
    carbs: 'कार्ब्स',
    protein: 'प्रथिने',
    fat: 'चरबी'
  },
  ur: {
    title: 'ورزش اور غذا',
    sub: 'آپ کا ذاتی لائیو ہیلتھ لاگ',
    weeklyCalendar: 'ہفتہ وار شیڈول',
    formDemoBtn: 'ورزش کا طریقہ دیکھیں',
    setsLabel: 'سیٹ',
    repsLabel: 'ریپس',
    weightLabel: 'وزن',
    formHint: 'صحیح پوزیشن برقرار رکھنے اور چوٹ سے بچنے کے لیے ورزش کا طریقہ دیکھیں۔',
    congrats: 'ورزش مکمل ہو گئی! بہت اچھے!',
    precaution: 'طبی احتیاط سرگرم',
    workoutTab: 'ورزش کا پلان',
    dietTab: 'غذائی پلان',
    calorieTarget: 'روزانہ کیلوری کا ہدف',
    carbs: 'کاربوہائیڈریٹ',
    protein: 'پروٹین',
    fat: 'چربی'
  }
};

const weeklyDays = [
  { dayName: 'Mon', dateNum: '18', active: false },
  { dayName: 'Tue', dateNum: '19', active: false },
  { dayName: 'Wed', dateNum: '20', active: false },
  { dayName: 'Thu', dateNum: '21', active: false },
  { dayName: 'Fri', dateNum: '22', active: false },
  { dayName: 'Sat', dateNum: '23', active: true }, // Today
  { dayName: 'Sun', dateNum: '24', active: false }
];

interface WorkoutTrackerProps {
  locale: 'en' | 'hi' | 'mr' | 'ur';
}

export default function WorkoutTracker({ locale }: WorkoutTrackerProps) {
  const t = translations[locale] ?? translations['en'];
  const [activeSubTab, setActiveSubTab] = useState<'workout' | 'diet'>('workout');

  // ── Live API Hooks ──
  const { data: workoutData, isLoading: isWorkoutLoading } = useWorkoutPlan();
  const { data: dietData, isLoading: isDietLoading } = useDietPlan();
  const { data: profile } = useMemberProfile();

  const [exercises, setExercises] = useState<any[]>([]);

  // Sync exercises from API
  useEffect(() => {
    if (workoutData && workoutData.exercises) {
      setExercises(
        workoutData.exercises.map((ex: any) => ({ ...ex, completed: false, showDemo: false }))
      );
    }
  }, [workoutData]);

  const toggleExerciseComplete = (id: string) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, completed: !ex.completed } : ex))
    );
  };

  const toggleShowDemo = (id: string) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, showDemo: !ex.showDemo } : ex))
    );
  };

  const isRtl = locale === 'ur';
  const allCompleted = exercises.length > 0 && exercises.every((ex) => ex.completed);

  if (isWorkoutLoading || isDietLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#CCFF00" />
        <Text style={styles.loadingText}>Fetching assigned fitness plans...</Text>
      </View>
    );
  }

  // Precaution notes alert
  const safetyNote = profile?.health_notes;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      
      {/* ── HEADER TITLE ── */}
      <View style={[styles.headerSection, isRtl && styles.headerSectionRtl]}>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.titleText}>{t.title}</Text>
          <Text style={styles.subText}>{t.sub}</Text>
        </View>
        <View style={styles.badgeWrap}>
          <Dumbbell size={20} color="#CCFF00" />
        </View>
      </View>

      {/* ── SUB-TABS (WORKOUT VS DIET) ── */}
      <View style={[styles.subTabContainer, isRtl && styles.subTabContainerRtl]}>
        <TouchableOpacity
          onPress={() => setActiveSubTab('workout')}
          style={[styles.subTabBtn, activeSubTab === 'workout' && styles.subTabBtnActive]}
        >
          <Text style={[styles.subTabBtnText, activeSubTab === 'workout' && styles.subTabBtnTextActive]}>
            {t.workoutTab}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveSubTab('diet')}
          style={[styles.subTabBtn, activeSubTab === 'diet' && styles.subTabBtnActive]}
        >
          <Text style={[styles.subTabBtnText, activeSubTab === 'diet' && styles.subTabBtnTextActive]}>
            {t.dietTab}
          </Text>
        </TouchableOpacity>
      </View>

      {activeSubTab === 'workout' ? (
        <>
          {/* ── WEEKLY CALENDAR STRIP ── */}
          <View style={styles.calendarSection}>
            <Text style={[styles.calendarTitle, isRtl && styles.calendarTitleRtl]}>
              {t.weeklyCalendar}
            </Text>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false} 
              contentContainerStyle={[styles.calendarScroll, isRtl && styles.calendarScrollRtl]}
            >
              {weeklyDays.map((d, index) => (
                <TouchableOpacity 
                  key={index}
                  activeOpacity={0.7}
                  style={[styles.calendarDay, d.active && styles.calendarDayActive]}
                >
                  <Text style={[styles.dayNameText, d.active && styles.dayNameActive]}>
                    {d.dayName}
                  </Text>
                  <Text style={[styles.dateText, d.active && styles.dateActive]}>
                    {d.dateNum}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* ── CLINICAL PRECAUTIONS BANNER (SPINAL WARNING) ── */}
          {safetyNote && (
            <View style={[styles.precautionBanner, isRtl && styles.precautionBannerRtl]}>
              <AlertTriangle size={18} color="#F59E0B" />
              <View style={styles.warningTextContainer}>
                <Text style={styles.warningTitle}>{t.precaution}</Text>
                <Text style={styles.warningDesc}>{safetyNote}</Text>
              </View>
            </View>
          )}

          {/* ── EXERCISES LIST CARDS ── */}
          <View style={styles.exerciseListContainer}>
            {exercises.map((ex) => (
              <View 
                key={ex.id} 
                style={[
                  styles.exerciseCard, 
                  ex.completed && styles.exerciseCardCompleted
                ]}
              >
                <View style={[styles.cardHeader, isRtl && styles.cardHeaderRtl]}>
                  <View style={[styles.exerciseInfoTitle, isRtl && styles.exerciseInfoTitleRtl]}>
                    <Dumbbell size={16} color={ex.completed ? '#8B93A8' : '#CCFF00'} />
                    <Text style={[styles.exerciseName, ex.completed && styles.exerciseNameCompleted]}>
                      {ex.name}
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => toggleExerciseComplete(ex.id)}
                    style={[styles.checkbox, ex.completed && styles.checkboxChecked]}
                  >
                    {ex.completed ? (
                      <Text style={styles.checkText}>✓</Text>
                    ) : (
                      <CheckSquare size={16} color="#8B93A8" />
                    )}
                  </TouchableOpacity>
                </View>

                <View style={[styles.metricsContainer, isRtl && styles.metricsContainerRtl]}>
                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>{t.setsLabel}</Text>
                    <View style={styles.metricValContainer}>
                      <Text style={styles.metricValText}>{ex.sets ?? '-'}</Text>
                    </View>
                  </View>

                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>{t.repsLabel}</Text>
                    <View style={styles.metricValContainer}>
                      <Text style={styles.metricValText}>{ex.reps ?? '-'}</Text>
                    </View>
                  </View>

                  {ex.weight_kg > 0 && (
                    <View style={styles.metricItem}>
                      <Text style={styles.metricLabel}>{t.weightLabel}</Text>
                      <View style={styles.metricValContainer}>
                        <Text style={styles.metricValText}>{ex.weight_kg} kg</Text>
                      </View>
                    </View>
                  )}
                </View>

                <View style={[styles.cardActions, isRtl && styles.cardActionsRtl]}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => toggleShowDemo(ex.id)}
                    style={[styles.demoBtn, ex.showDemo && styles.demoBtnActive]}
                  >
                    <PlayCircle size={14} color={ex.showDemo ? '#0B0F19' : '#CCFF00'} />
                    <Text style={[styles.demoBtnText, ex.showDemo && styles.demoBtnTextActive]}>
                      {t.formDemoBtn}
                    </Text>
                  </TouchableOpacity>
                </View>

                {ex.showDemo && (
                  <View style={styles.demoPanel}>
                    <View style={styles.demoVisualFrame}>
                      <PlayCircle size={28} color="#CCFF00" style={styles.demoPlayCenter} />
                      <Text style={styles.demoLoopIndicator}>[ LOOPING FORM CHECK ]</Text>
                    </View>
                    <View style={[styles.demoInfoWrap, isRtl && styles.demoInfoWrapRtl]}>
                      <Info size={12} color="#00E5FF" />
                      <Text style={styles.demoInfoText}>{ex.notes || 'Focus on slow eccentric motion.'}</Text>
                    </View>
                  </View>
                )}

              </View>
            ))}
          </View>

          {allCompleted && (
            <View style={styles.congratsCard}>
              <Award size={36} color="#CCFF00" />
              <Text style={styles.congratsTitle}>{t.congrats}</Text>
            </View>
          )}
        </>
      ) : (
        /* ── NUTRITION PLAN SUB-TAB ── */
        <View style={styles.dietContainer}>
          <View style={styles.calorieCard}>
            <Apple size={24} color="#CCFF00" />
            <Text style={styles.calorieLabel}>{t.calorieTarget}</Text>
            <Text style={styles.calorieNumber}>{dietData?.daily_calorie_target ?? 2200} kcal</Text>
          </div>

          <View style={styles.macroCard}>
            <View style={styles.macroItem}>
              <Text style={styles.macroTitle}>{t.carbs}</Text>
              <Text style={styles.macroText}>{dietData?.carbs_grams ?? 250}g</Text>
            </View>
            <View style={styles.macroItem}>
              <Text style={styles.macroTitle}>{t.protein}</Text>
              <Text style={styles.macroText}>{dietData?.protein_grams ?? 130}g</Text>
            </View>
            <View style={styles.macroItem}>
              <Text style={styles.macroTitle}>{t.fat}</Text>
              <Text style={styles.macroText}>{dietData?.fat_grams ?? 60}g</Text>
            </View>
          </View>

          <Text style={[styles.mealsHeader, isRtl && styles.mealsHeaderRtl]}>Meal Breakdowns</Text>
          <View style={styles.mealsList}>
            {(dietData?.meals ?? [
              { name: 'Oats & Whey Protein', type: 'breakfast' },
              { name: 'Chicken Breast & Brown Rice', type: 'lunch' }
            ]).map((meal: any, idx: number) => (
              <View key={idx} style={[styles.mealItemCard, isRtl && styles.mealItemCardRtl]}>
                <Text style={styles.mealName}>{meal.name}</Text>
                <Text style={styles.mealTypeBadge}>{meal.type}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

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
  subTabContainer: {
    flexDirection: 'row',
    backgroundColor: '#121824',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
  },
  subTabContainerRtl: {
    flexDirection: 'row-reverse',
  },
  subTabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  subTabBtnActive: {
    backgroundColor: '#1E2640',
  },
  subTabBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#8B93A8',
  },
  subTabBtnTextActive: {
    color: '#CCFF00',
  },
  calendarSection: {
    gap: 10,
  },
  calendarTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#CCFF00',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  calendarTitleRtl: {
    textAlign: 'right',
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
  precautionBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.2)',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
  },
  precautionBannerRtl: {
    flexDirection: 'row-reverse',
  },
  warningTextContainer: {
    flex: 1,
    gap: 4,
  },
  warningTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#F59E0B',
  },
  warningDesc: {
    fontSize: 11,
    color: '#8B93A8',
    lineHeight: 16,
  },
  exerciseListContainer: {
    gap: 16,
  },
  exerciseCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  exerciseCardCompleted: {
    borderColor: 'rgba(240, 242, 248, 0.02)',
    opacity: 0.7,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardHeaderRtl: {
    flexDirection: 'row-reverse',
  },
  exerciseInfoTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  exerciseInfoTitleRtl: {
    flexDirection: 'row-reverse',
  },
  exerciseName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#F0F2F8',
  },
  exerciseNameCompleted: {
    color: '#8B93A8',
    textDecorationLine: 'line-through',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(240, 242, 248, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B0F19',
  },
  checkboxChecked: {
    backgroundColor: '#CCFF00',
    borderColor: '#CCFF00',
  },
  checkText: {
    color: '#0B0F19',
    fontWeight: 'bold',
    fontSize: 12,
  },
  metricsContainer: {
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    paddingVertical: 10,
  },
  metricsContainerRtl: {
    flexDirection: 'row-reverse',
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  metricLabel: {
    fontSize: 10,
    color: '#8B93A8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },
  metricValContainer: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    borderRadius: 8,
    paddingVertical: 4,
    width: '100%',
    alignItems: 'center',
  },
  metricValText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#F0F2F8',
    fontFamily: 'monospace',
  },
  cardActions: {
    flexDirection: 'row',
  },
  cardActionsRtl: {
    flexDirection: 'row-reverse',
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(204, 255, 0, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.12)',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 6,
  },
  demoBtnActive: {
    backgroundColor: '#CCFF00',
    borderColor: '#CCFF00',
  },
  demoBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#CCFF00',
  },
  demoBtnTextActive: {
    color: '#0B0F19',
  },
  demoPanel: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  demoVisualFrame: {
    height: 100,
    backgroundColor: '#121824',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(204, 255, 0, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoPlayCenter: {
    opacity: 0.15,
  },
  demoLoopIndicator: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: 'bold',
    color: '#CCFF00',
    fontFamily: 'monospace',
  },
  demoInfoWrap: {
    flexDirection: 'row',
    gap: 8,
  },
  demoInfoWrapRtl: {
    flexDirection: 'row-reverse',
  },
  demoInfoText: {
    fontSize: 11,
    color: '#8B93A8',
    lineHeight: 15,
    flex: 1,
  },
  congratsCard: {
    backgroundColor: 'rgba(34, 197, 94, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  congratsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#CCFF00',
    marginTop: 4,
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
  dietContainer: {
    gap: 16,
  },
  calorieCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.06)',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  calorieLabel: {
    color: '#8B93A8',
    fontSize: 12,
    fontWeight: '600',
  },
  calorieNumber: {
    color: '#CCFF00',
    fontSize: 28,
    fontWeight: '900',
    fontFamily: 'monospace',
  },
  macroCard: {
    flexDirection: 'row',
    gap: 12,
  },
  macroItem: {
    flex: 1,
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  macroTitle: {
    color: '#8B93A8',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  macroText: {
    color: '#F0F2F8',
    fontSize: 15,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  mealsHeader: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#CCFF00',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 10,
  },
  mealsHeaderRtl: {
    textAlign: 'right',
  },
  mealsList: {
    gap: 10,
  },
  mealItemCard: {
    backgroundColor: '#121824',
    borderWidth: 1,
    borderColor: 'rgba(240, 242, 248, 0.04)',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mealItemCardRtl: {
    flexDirection: 'row-reverse',
  },
  mealName: {
    color: '#F0F2F8',
    fontSize: 13,
    fontWeight: 'bold',
  },
  mealTypeBadge: {
    color: '#00E5FF',
    backgroundColor: 'rgba(0, 229, 255, 0.1)',
    fontSize: 10,
    fontWeight: 'bold',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 4,
    textTransform: 'uppercase',
  },
});

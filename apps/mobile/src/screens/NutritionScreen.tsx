import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useDietPlan } from '@pulsefit/api-client';

// ── Color constants (matching COLORS from @pulsefit/constants) ──────────────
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
  FAT_RED: '#EF4444',
  ORANGE: '#FFB347',
} as const;

// ── Types ────────────────────────────────────────────────────────────────────
interface MacroData {
  consumed: number;
  target: number;
}

interface DietMeal {
  id: string;
  meal_type: string;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  description?: string;
}

interface WeekDay {
  label: string;
  consumed: number;
  target: number;
  isToday: boolean;
}

// ── Animated SVG Ring ────────────────────────────────────────────────────────
interface MacroRingProps {
  consumed: number;
  target: number;
  color: string;
  label: string;
  unit?: string;
}

function MacroRing({ consumed, target, color, label, unit = 'g' }: MacroRingProps) {
  const size = 88;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const progress = target > 0 ? Math.min(1, consumed / target) : 0;
  const animatedOffset = useRef(new Animated.Value(circumference)).current;

  useEffect(() => {
    Animated.timing(animatedOffset, {
      toValue: circumference - progress * circumference,
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [progress, circumference, animatedOffset]);

  const AnimatedCircle = Animated.createAnimatedComponent(Circle);

  return (
    <View style={styles.ringWrapper}>
      <Svg width={size} height={size}>
        <Circle
          stroke="rgba(240, 242, 248, 0.06)"
          fill="transparent"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
        />
        <AnimatedCircle
          stroke={color}
          fill="transparent"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={animatedOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text style={[styles.ringNumber, { color }]}>{consumed}</Text>
        <Text style={styles.ringTarget}>/{target}{unit}</Text>
      </View>
      <Text style={styles.ringLabel}>{label}</Text>
    </View>
  );
}

// ── Calorie Progress Bar ─────────────────────────────────────────────────────
interface CalorieBarProps {
  consumed: number;
  target: number;
}

function CalorieBar({ consumed, target }: CalorieBarProps) {
  const animWidth = useRef(new Animated.Value(0)).current;
  const progress = target > 0 ? Math.min(1, consumed / target) : 0;
  const isOver = consumed > target;

  useEffect(() => {
    Animated.timing(animWidth, {
      toValue: progress,
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [progress, animWidth]);

  const consumed1200 = consumed.toLocaleString('en-IN');
  const target2200 = target.toLocaleString('en-IN');

  return (
    <View style={styles.calorieCard}>
      <View style={styles.calorieHeader}>
        <Text style={styles.calorieTitle}>Daily Calories</Text>
        <Text style={styles.calorieNumbers}>
          <Text style={styles.calorieConsumed}>{consumed1200}</Text>
          <Text style={styles.calorieSlash}> / {target2200} kcal</Text>
        </Text>
      </View>
      <View
        style={styles.progressTrack}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Calorie progress: ${consumed} of ${target} calories consumed`}
        accessibilityValue={{ min: 0, max: target, now: consumed }}
      >
        <Animated.View
          style={[
            styles.progressFill,
            {
              width: animWidth.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
              backgroundColor: isOver ? C.STATE_ERROR : C.ACCENT_VOLT,
            },
          ]}
        />
      </View>
      <Text style={styles.calorieRemaining}>
        {isOver
          ? `${(consumed - target).toLocaleString('en-IN')} kcal over target`
          : `${(target - consumed).toLocaleString('en-IN')} kcal remaining`}
      </Text>
    </View>
  );
}

// ── Meal Card ─────────────────────────────────────────────────────────────────
const MEAL_COLORS: Record<string, string> = {
  breakfast: '#F59E0B',
  lunch: C.ACCENT_CYAN,
  dinner: '#8B5CF6',
  'pre-workout': C.ACCENT_VOLT,
  'post-workout': C.STATE_SUCCESS,
  snack: '#EC4899',
};

function MealCard({ meal }: { meal: DietMeal }) {
  const [expanded, setExpanded] = useState(false);
  const badgeColor = MEAL_COLORS[meal.meal_type.toLowerCase()] ?? C.TEXT_SECONDARY;

  return (
    <View style={styles.mealCard}>
      <TouchableOpacity
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.8}
        accessibilityLabel={`${meal.meal_type} meal: ${meal.name}, ${meal.calories} calories. Tap to ${expanded ? 'collapse' : 'expand'}`}
        accessibilityRole="button"
        style={styles.mealCardHeader}
      >
        <View style={styles.mealHeaderLeft}>
          <View style={[styles.mealTypeBadge, { backgroundColor: `${badgeColor}18`, borderColor: `${badgeColor}40` }]}>
            <Text style={[styles.mealTypeBadgeText, { color: badgeColor }]}>
              {meal.meal_type.toUpperCase()}
            </Text>
          </View>
          <View style={styles.mealInfo}>
            <Text style={styles.mealName} numberOfLines={1}>{meal.name}</Text>
            <Text style={styles.mealCalories}>{meal.calories} kcal</Text>
          </View>
        </View>
        <Text style={styles.mealExpandIcon}>{expanded ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {/* Macro chips */}
      <View style={styles.mealMacros}>
        <View style={[styles.macroChip, { backgroundColor: 'rgba(204,255,0,0.08)' }]}>
          <Text style={[styles.macroChipText, { color: C.ACCENT_VOLT }]}>P {meal.protein_g}g</Text>
        </View>
        <View style={[styles.macroChip, { backgroundColor: 'rgba(0,229,255,0.08)' }]}>
          <Text style={[styles.macroChipText, { color: C.ACCENT_CYAN }]}>C {meal.carbs_g}g</Text>
        </View>
        <View style={[styles.macroChip, { backgroundColor: 'rgba(239,68,68,0.08)' }]}>
          <Text style={[styles.macroChipText, { color: C.FAT_RED }]}>F {meal.fat_g}g</Text>
        </View>
      </View>

      {expanded && meal.description ? (
        <Text style={styles.mealDesc}>{meal.description}</Text>
      ) : null}
    </View>
  );
}

// ── Weekly Chart ─────────────────────────────────────────────────────────────
function WeeklyChart({ days }: { days: WeekDay[] }) {
  const maxCal = Math.max(...days.map((d) => Math.max(d.consumed, d.target)), 1);

  return (
    <View style={styles.chartCard}>
      <Text style={styles.sectionTitle}>Weekly Summary</Text>
      <View style={styles.chartBars}>
        {days.map((day) => {
          const pct = day.consumed / maxCal;
          const barColor =
            day.isToday
              ? C.ACCENT_VOLT
              : day.consumed >= day.target
              ? C.ACCENT_VOLT
              : day.consumed > 0
              ? C.ORANGE
              : C.BG_ELEVATED;
          return (
            <View key={day.label} style={styles.chartBarCol}>
              <View style={styles.chartBarTrack}>
                {/* Target line */}
                <View
                  style={[
                    styles.chartTargetLine,
                    { bottom: `${(day.target / maxCal) * 100}%` as any },
                  ]}
                />
                <View
                  style={[
                    styles.chartBar,
                    {
                      height: `${pct * 100}%` as any,
                      backgroundColor: barColor,
                      opacity: day.consumed > 0 ? 1 : 0.2,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.chartDayLabel, day.isToday && styles.chartDayLabelToday]}>
                {day.label}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.chartLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: C.ACCENT_VOLT }]} />
          <Text style={styles.legendText}>On Target</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: C.ORANGE }]} />
          <Text style={styles.legendText}>Under Target</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: C.STATE_ERROR }]} />
          <Text style={styles.legendText}>Over Target</Text>
        </View>
      </View>
    </View>
  );
}

// ── Quick Log Modal ──────────────────────────────────────────────────────────
const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Pre-Workout', 'Post-Workout', 'Snack'];

interface QuickLogModalProps {
  visible: boolean;
  onClose: () => void;
  memberId: string;
}

function QuickLogModal({ visible, onClose, memberId }: QuickLogModalProps) {
  const [selectedMealType, setSelectedMealType] = useState('Breakfast');
  const [foodName, setFoodName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [isLogging, setIsLogging] = useState(false);

  const handleLog = async () => {
    if (!foodName.trim() || !calories.trim()) {
      Alert.alert('Missing Fields', 'Please enter food name and calories.');
      return;
    }
    setIsLogging(true);
    try {
      const response = await fetch(`http://localhost:8000/api/v1/members/${memberId}/diet-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meal_type: selectedMealType.toLowerCase().replace('-', '_'),
          food_name: foodName,
          calories: parseInt(calories, 10),
          protein_g: parseFloat(protein) || 0,
          carbs_g: parseFloat(carbs) || 0,
          fat_g: parseFloat(fat) || 0,
        }),
      });
      if (response.ok) {
        Alert.alert('Logged!', `${foodName} has been logged to your diet.`);
        setFoodName('');
        setCalories('');
        setProtein('');
        setCarbs('');
        setFat('');
        onClose();
      } else {
        Alert.alert('Error', 'Failed to log meal. Please try again.');
      }
    } catch {
      Alert.alert('Network Error', 'Could not reach the server. Check your connection.');
    } finally {
      setIsLogging(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Log a Meal</Text>

          {/* Meal type chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mealTypeScroll}>
            {MEAL_TYPES.map((type) => (
              <TouchableOpacity
                key={type}
                onPress={() => setSelectedMealType(type)}
                accessibilityLabel={`Select ${type} as meal type`}
                accessibilityRole="button"
                style={[
                  styles.mealTypeChip,
                  selectedMealType === type && styles.mealTypeChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.mealTypeChipText,
                    selectedMealType === type && styles.mealTypeChipTextActive,
                  ]}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.inputLabel}>Food Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Chicken Rice Bowl"
            placeholderTextColor={C.TEXT_SECONDARY}
            value={foodName}
            onChangeText={setFoodName}
            accessibilityLabel="Food name input"
          />

          <Text style={styles.inputLabel}>Calories (kcal)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 450"
            placeholderTextColor={C.TEXT_SECONDARY}
            value={calories}
            onChangeText={setCalories}
            keyboardType="numeric"
            accessibilityLabel="Calories input"
          />

          <Text style={styles.inputLabel}>Macros</Text>
          <View style={styles.macroRow}>
            <View style={styles.macroInputWrap}>
              <Text style={styles.macroInputLabel}>Protein (g)</Text>
              <TextInput
                style={[styles.input, styles.macroInput]}
                placeholder="0"
                placeholderTextColor={C.TEXT_SECONDARY}
                value={protein}
                onChangeText={setProtein}
                keyboardType="numeric"
                accessibilityLabel="Protein grams input"
              />
            </View>
            <View style={styles.macroInputWrap}>
              <Text style={styles.macroInputLabel}>Carbs (g)</Text>
              <TextInput
                style={[styles.input, styles.macroInput]}
                placeholder="0"
                placeholderTextColor={C.TEXT_SECONDARY}
                value={carbs}
                onChangeText={setCarbs}
                keyboardType="numeric"
                accessibilityLabel="Carbs grams input"
              />
            </View>
            <View style={styles.macroInputWrap}>
              <Text style={styles.macroInputLabel}>Fat (g)</Text>
              <TextInput
                style={[styles.input, styles.macroInput]}
                placeholder="0"
                placeholderTextColor={C.TEXT_SECONDARY}
                value={fat}
                onChangeText={setFat}
                keyboardType="numeric"
                accessibilityLabel="Fat grams input"
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={handleLog}
            activeOpacity={0.85}
            disabled={isLogging}
            accessibilityLabel="Log meal button"
            accessibilityRole="button"
            style={styles.logButton}
          >
            {isLogging ? (
              <ActivityIndicator color={C.BG_PRIMARY} />
            ) : (
              <Text style={styles.logButtonText}>Log Meal</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.7}
            accessibilityLabel="Cancel and close log modal"
            accessibilityRole="button"
            style={styles.cancelButton}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Skeleton Loader ──────────────────────────────────────────────────────────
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
      style={[
        { height, backgroundColor: C.BG_ELEVATED, borderRadius: 12, opacity: anim },
        style,
      ]}
    />
  );
}

// ── Main Screen ──────────────────────────────────────────────────────────────
interface NutritionScreenProps {
  locale?: string;
  memberId?: string;
  onNavigateToNotifications?: () => void;
}

export default function NutritionScreen({ memberId = 'me' }: NutritionScreenProps) {
  const [fabVisible, setFabVisible] = useState(false);
  const { data: dietPlan, isLoading, isError } = useDietPlan();

  // Derive macro totals from diet plan
  const meals: DietMeal[] = Array.isArray(dietPlan?.meals) ? dietPlan.meals : [];

  const protein: MacroData = {
    consumed: meals.reduce((s: number, m: DietMeal) => s + (m.protein_g ?? 0), 0),
    target: dietPlan?.protein_target_g ?? 150,
  };
  const carbsMacro: MacroData = {
    consumed: meals.reduce((s: number, m: DietMeal) => s + (m.carbs_g ?? 0), 0),
    target: dietPlan?.carbs_target_g ?? 250,
  };
  const fatMacro: MacroData = {
    consumed: meals.reduce((s: number, m: DietMeal) => s + (m.fat_g ?? 0), 0),
    target: dietPlan?.fat_target_g ?? 60,
  };
  const caloriesConsumed = meals.reduce((s: number, m: DietMeal) => s + (m.calories ?? 0), 0);
  const caloriesTarget = dietPlan?.calorie_target ?? 2200;

  // Weekly dummy structure from plan (API returns weekly_summary if available)
  const today = new Date().getDay(); // 0=Sun
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklyData: WeekDay[] = (dietPlan?.weekly_summary ?? []).map((d: any, i: number) => ({
    label: dayLabels[i] ?? '',
    consumed: d.calories_consumed ?? 0,
    target: d.calorie_target ?? caloriesTarget,
    isToday: i === today,
  }));

  // Fallback if no weekly data: show 7 empty bars with today highlighted
  const weekDays: WeekDay[] =
    weeklyData.length === 7
      ? weeklyData
      : dayLabels.map((label, i) => ({
          label,
          consumed: i < today ? caloriesConsumed : 0,
          target: caloriesTarget,
          isToday: i === today,
        }));

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* ── Header ── */}
        <View style={styles.screenHeader}>
          <Text style={styles.screenTitle}>Nutrition</Text>
          <Text style={styles.screenSub}>Track your daily macros & meals</Text>
        </View>

        {/* ── Loading State ── */}
        {isLoading && (
          <View style={styles.skeletonSection}>
            <SkeletonBlock height={110} />
            <SkeletonBlock height={80} style={{ marginTop: 12 }} />
            <SkeletonBlock height={200} style={{ marginTop: 12 }} />
          </View>
        )}

        {/* ── Error / Empty State ── */}
        {isError && !isLoading && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🥗</Text>
            <Text style={styles.emptyTitle}>No Diet Plan Assigned</Text>
            <Text style={styles.emptySubtext}>
              Ask your trainer to set up your diet plan. It will appear here once assigned.
            </Text>
          </View>
        )}

        {/* ── Content ── */}
        {!isLoading && !isError && (
          <>
            {/* Section 1: Macro Rings */}
            <View style={styles.ringsCard}>
              <Text style={styles.sectionTitle}>Today&apos;s Macros</Text>
              <View style={styles.ringsRow}>
                <MacroRing
                  consumed={protein.consumed}
                  target={protein.target}
                  color={C.ACCENT_VOLT}
                  label="Protein"
                />
                <MacroRing
                  consumed={carbsMacro.consumed}
                  target={carbsMacro.target}
                  color={C.ACCENT_CYAN}
                  label="Carbs"
                />
                <MacroRing
                  consumed={fatMacro.consumed}
                  target={fatMacro.target}
                  color={C.FAT_RED}
                  label="Fat"
                />
              </View>
            </View>

            {/* Section 2: Calorie Bar */}
            <CalorieBar consumed={caloriesConsumed} target={caloriesTarget} />

            {/* Section 3: Meal Plan */}
            <View style={styles.mealSection}>
              <Text style={styles.sectionTitle}>Today&apos;s Meal Plan</Text>
              {meals.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptySubtext}>No meals found in your diet plan.</Text>
                </View>
              ) : (
                meals.map((meal) => <MealCard key={meal.id} meal={meal} />)
              )}
            </View>

            {/* Section 4: Weekly Chart */}
            <WeeklyChart days={weekDays} />
          </>
        )}

        {/* Bottom spacer for FAB */}
        <View style={styles.fabSpacer} />
      </ScrollView>

      {/* ── Floating Action Button ── */}
      <TouchableOpacity
        onPress={() => setFabVisible(true)}
        activeOpacity={0.85}
        accessibilityLabel="Open quick meal log"
        accessibilityRole="button"
        style={styles.fab}
      >
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>

      {/* ── Quick Log Modal ── */}
      <QuickLogModal
        visible={fabVisible}
        onClose={() => setFabVisible(false)}
        memberId={memberId}
      />
    </View>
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
    paddingBottom: 100,
    gap: 16,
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
  skeletonSection: {
    gap: 12,
  },
  emptyCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    fontSize: 36,
  },
  emptyTitle: {
    color: C.TEXT_PRIMARY,
    fontSize: 15,
    fontWeight: 'bold',
  },
  emptySubtext: {
    color: C.TEXT_SECONDARY,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  // Macro Rings
  ringsCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 16,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: C.ACCENT_VOLT,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 16,
  },
  ringsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  ringWrapper: {
    alignItems: 'center',
    gap: 6,
  },
  ringCenter: {
    position: 'absolute',
    top: 22,
    alignItems: 'center',
  },
  ringNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  ringTarget: {
    fontSize: 9,
    color: C.TEXT_SECONDARY,
    fontFamily: 'monospace',
  },
  ringLabel: {
    fontSize: 11,
    color: C.TEXT_SECONDARY,
    fontWeight: '600',
    marginTop: 4,
  },
  // Calorie Bar
  calorieCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 16,
    padding: 20,
    gap: 10,
  },
  calorieHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calorieTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: C.TEXT_PRIMARY,
  },
  calorieNumbers: {
    fontSize: 13,
  },
  calorieConsumed: {
    color: C.ACCENT_VOLT,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  calorieSlash: {
    color: C.TEXT_SECONDARY,
    fontFamily: 'monospace',
  },
  progressTrack: {
    height: 10,
    backgroundColor: C.BG_ELEVATED,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  calorieRemaining: {
    fontSize: 11,
    color: C.TEXT_SECONDARY,
  },
  // Meal Section
  mealSection: {
    gap: 12,
  },
  mealCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  mealCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mealHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  mealTypeBadge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  mealTypeBadgeText: {
    fontSize: 8,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  mealInfo: {
    flex: 1,
  },
  mealName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: C.TEXT_PRIMARY,
  },
  mealCalories: {
    fontSize: 11,
    color: C.TEXT_SECONDARY,
    marginTop: 2,
  },
  mealExpandIcon: {
    color: C.TEXT_SECONDARY,
    fontSize: 10,
  },
  mealMacros: {
    flexDirection: 'row',
    gap: 8,
  },
  macroChip: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  macroChipText: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  mealDesc: {
    fontSize: 12,
    color: C.TEXT_SECONDARY,
    lineHeight: 18,
    borderTopWidth: 1,
    borderTopColor: C.BORDER_SUBTLE,
    paddingTop: 8,
  },
  // Weekly Chart
  chartCard: {
    backgroundColor: C.BG_SECONDARY,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
    borderRadius: 16,
    padding: 20,
  },
  chartBars: {
    flexDirection: 'row',
    height: 100,
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  chartBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  chartBarTrack: {
    flex: 1,
    width: '70%',
    backgroundColor: C.BG_ELEVATED,
    borderRadius: 4,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    position: 'relative',
  },
  chartBar: {
    borderRadius: 4,
    minHeight: 4,
  },
  chartTargetLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(240,242,248,0.15)',
  },
  chartDayLabel: {
    fontSize: 9,
    color: C.TEXT_SECONDARY,
    fontWeight: '600',
  },
  chartDayLabelToday: {
    color: C.ACCENT_VOLT,
    fontWeight: 'bold',
  },
  chartLegend: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10,
    color: C.TEXT_SECONDARY,
  },
  fabSpacer: {
    height: 20,
  },
  // FAB
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.ACCENT_VOLT,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.ACCENT_VOLT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  fabIcon: {
    fontSize: 28,
    fontWeight: 'bold',
    color: C.BG_PRIMARY,
    lineHeight: 30,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: C.BG_SECONDARY,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 40,
    gap: 12,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: C.BORDER_DEFAULT,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: C.TEXT_PRIMARY,
    marginBottom: 4,
  },
  mealTypeScroll: {
    flexGrow: 0,
  },
  mealTypeChip: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: C.BG_ELEVATED,
    marginRight: 8,
    borderWidth: 1,
    borderColor: C.BORDER_SUBTLE,
  },
  mealTypeChipActive: {
    backgroundColor: 'rgba(204,255,0,0.12)',
    borderColor: C.ACCENT_VOLT,
  },
  mealTypeChipText: {
    fontSize: 12,
    color: C.TEXT_SECONDARY,
    fontWeight: '600',
  },
  mealTypeChipTextActive: {
    color: C.ACCENT_VOLT,
  },
  inputLabel: {
    fontSize: 11,
    color: C.TEXT_SECONDARY,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: C.BG_ELEVATED,
    borderWidth: 1,
    borderColor: C.BORDER_DEFAULT,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    color: C.TEXT_PRIMARY,
    fontSize: 14,
  },
  macroRow: {
    flexDirection: 'row',
    gap: 8,
  },
  macroInputWrap: {
    flex: 1,
    gap: 4,
  },
  macroInputLabel: {
    fontSize: 10,
    color: C.TEXT_SECONDARY,
  },
  macroInput: {
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  logButton: {
    backgroundColor: C.ACCENT_VOLT,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  logButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: C.BG_PRIMARY,
  },
  cancelButton: {
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    color: C.TEXT_SECONDARY,
    fontWeight: '600',
  },
});

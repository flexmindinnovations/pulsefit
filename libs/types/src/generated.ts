// ── Generated type interfaces mirroring FastAPI schemas ───────────────────────

export interface UserResponse {
  id: string;
  email: string;
  phone: string | null;
  role: 'admin' | 'trainer' | 'member';
  gym_id: string | null;
  is_active: boolean;
  is_verified: boolean;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: UserResponse;
}

export interface SubscriptionBasicResponse {
  id: string;
  plan_id: string;
  plan_name: string;
  start_date: string;
  end_date: string;
  status: 'active' | 'expired' | 'cancelled' | 'paused' | 'pending';
  auto_renew: boolean;
}

export interface TrainerBasicResponse {
  id: string;
  first_name: string;
  last_name: string;
  specialties: string[];
  bio: string | null;
  certifications: string[];
}

export interface MemberProfileResponse {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string;
  date_of_birth: string | null;
  gender: 'male' | 'female' | 'other' | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  profile_photo_url: string | null;
  health_notes: string | null;
  is_active: boolean;
  streak_days?: number;
  subscriptions?: SubscriptionBasicResponse[];
}

export interface MemberHomeResponse {
  member: MemberProfileResponse;
  active_subscription: SubscriptionBasicResponse | null;
  days_left: number | null;
  assigned_trainer: TrainerBasicResponse | null;
  qr_token: string | null;
}

export interface AttendanceResponse {
  id: string;
  member_id: string;
  class_id: string | null;
  check_in: string;
  check_out: string | null;
  method: 'qr' | 'manual' | 'biometric';
  is_verified: boolean;
}

export interface PeakHoursHourResponse {
  hour: string;
  checkins: number;
}

export interface ClassScheduleResponse {
  id: string;
  name: string;
  trainer_name: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  max_capacity: number;
  bookings: any[];
  user_booked?: boolean;
}

export interface PaymentResponse {
  id: string;
  member_id: string;
  amount: number;
  taxable_subtotal: number;
  cgst_amount: number;
  sgst_amount: number;
  currency: 'INR' | 'USD';
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  gateway: 'razorpay' | 'cashfree' | 'manual';
  gateway_order_id: string | null;
  gateway_payment_id: string | null;
  created_at: string;
  method: string;
}

export interface PricingPlanResponse {
  id: string;
  name: string;
  description: string;
  price: number;
  duration_days: number;
  features: string[];
}

export interface WorkoutExerciseResponse {
  id: string;
  name: string;
  exercise_type: 'strength' | 'cardio' | 'flexibility' | 'hiit' | 'yoga' | 'sport';
  sets: number;
  reps: number;
  weight_kg: number;
  notes: string | null;
  video_url: string | null;
}

export interface WorkoutPlanResponse {
  id: string;
  name: string;
  description: string | null;
  exercises: WorkoutExerciseResponse[];
}

export interface DietMealResponse {
  name: string;
  type: 'breakfast' | 'lunch' | 'dinner' | 'pre_workout' | 'post_workout' | 'snack';
}

export interface DietPlanResponse {
  id: string;
  daily_calorie_target: number;
  protein_grams: number;
  carbs_grams: number;
  fat_grams: number;
  meals: DietMealResponse[];
}

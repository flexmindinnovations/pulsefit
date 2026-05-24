import { z } from 'zod';

// ── Auth ───────────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Must contain at least one number'),
  first_name: z.string().min(1, 'First name is required').max(100),
  last_name: z.string().min(1, 'Last name is required').max(100),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid phone number')
    .optional()
    .or(z.literal('')),
});

// ── Member ─────────────────────────────────────────────────────────────────────
export const memberSchema = z.object({
  first_name: z.string().min(1, 'First name is required').max(100),
  last_name: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email().optional().or(z.literal('')),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid phone number')
    .optional()
    .or(z.literal('')),
  date_of_birth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
  address: z.string().max(500).optional(),
  emergency_contact_name: z.string().max(200).optional(),
  emergency_contact_phone: z
    .string()
    .regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid emergency contact phone number')
    .optional()
    .or(z.literal('')),
  preferred_language: z.enum(['en', 'hi', 'mr', 'ur']).default('en'),
  health_notes: z.string().max(2000).optional(),
});

// ── Subscription plan ──────────────────────────────────────────────────────────
export const subscriptionPlanSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  duration_days: z.number().int().min(1).max(3650),
  price: z.number().min(0),
  currency: z.enum(['INR', 'USD']).default('INR'),
  features: z.array(z.string()).default([]),
  max_sessions_per_week: z.number().int().min(1).optional(),
});

// ── Payment ────────────────────────────────────────────────────────────────────
export const paymentSchema = z.object({
  member_id: z.string().uuid(),
  plan_id: z.string().uuid(),
  gateway: z.enum(['razorpay', 'cashfree', 'manual']),
  amount: z.number().positive(),
});

// ── Workout ────────────────────────────────────────────────────────────────────
export const exerciseSchema = z.object({
  name: z.string().min(1).max(255),
  exercise_type: z.enum(['strength', 'cardio', 'flexibility', 'hiit', 'yoga', 'sport']),
  sets: z.number().int().min(1).optional(),
  reps: z.number().int().min(1).optional(),
  weight_kg: z.number().min(0).optional(),
  duration_seconds: z.number().int().min(1).optional(),
  distance_meters: z.number().min(0).optional(),
  rest_seconds: z.number().int().min(0).default(60),
  notes: z.string().max(500).optional(),
});

export const workoutPlanSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  goal: z.string().max(255).optional(),
  weeks_duration: z.number().int().min(1).max(52).optional(),
  days_per_week: z.number().int().min(1).max(7).optional(),
  exercises: z.array(exerciseSchema).default([]),
});

// ── Export inferred types ──────────────────────────────────────────────────────
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type MemberInput = z.infer<typeof memberSchema>;
export type SubscriptionPlanInput = z.infer<typeof subscriptionPlanSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
export type ExerciseInput = z.infer<typeof exerciseSchema>;
export type WorkoutPlanInput = z.infer<typeof workoutPlanSchema>;

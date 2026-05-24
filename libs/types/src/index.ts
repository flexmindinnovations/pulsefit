// ── Auto-generated types from FastAPI OpenAPI schema ─────────────────────────
// Run: nx codegen api   (requires API to be running)
// Output: libs/types/src/generated.ts
export * from './generated';

// ── Manual base types shared across web and mobile ────────────────────────────
export type UserRole = 'admin' | 'trainer' | 'member';
export type SupportedLocale = 'en' | 'hi' | 'mr' | 'ur';
export type AttendanceMethod = 'qr' | 'manual' | 'biometric';
export type PaymentGateway = 'razorpay' | 'cashfree' | 'manual';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';
export type SubscriptionStatus = 'active' | 'expired' | 'cancelled' | 'paused' | 'pending';
export type ExerciseType = 'strength' | 'cardio' | 'flexibility' | 'hiit' | 'yoga' | 'sport';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'pre_workout' | 'post_workout' | 'snack';
export type NotificationChannel = 'whatsapp' | 'push' | 'sms' | 'email';

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface ApiError {
  detail: string;
  status_code?: number;
}

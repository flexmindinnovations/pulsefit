/**
 * PulseFit — Central Constants & Configuration Hub
 * Single source of truth for all static values across web, mobile, and backend.
 * All UI strings must be referenced from here; display text via i18n.t(key).
 */

// ────────────────────────────────────────────────────────────────────────────
// APPLICATION CONFIG
// ────────────────────────────────────────────────────────────────────────────

export const APP_CONFIG = {
  // QR Code & Security
  QR_REFRESH_INTERVAL: 15, // seconds
  QR_REFRESH_INTERVAL_MS: 15000, // milliseconds
  SESSION_TIMEOUT: 30, // minutes

  // Pagination
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 20,

  // Taxes (India)
  GST_RATE: 0.18, // 18%
  CGST_RATE: 0.09, // 9%
  SGST_RATE: 0.09, // 9%

  // Currency
  DEFAULT_CURRENCY: 'INR',
  CURRENCY_SYMBOL: '₹',

  // Localization
  DEFAULT_LOCALE: 'en',
  SUPPORTED_LOCALES: ['en', 'hi', 'mr', 'ur'],

  // Health & Attendance Thresholds
  ATTENDANCE_GAP_DAYS_AT_RISK: 7,
  MAX_HEALTH_NOTES_PREVIEW_LENGTH: 120,

  // Membership & Expiry
  MEMBERSHIP_EXPIRY_WARNING_DAYS: [7, 3], // days before expiry to warn
  EXPIRY_SOON_THRESHOLD_DAYS: 3, // how many days = "expiring soon"

  // Bulk Operations
  MAX_BULK_UPLOAD_ROWS: 1000,
  MAX_FILE_SIZE_MB: 10,
} as const;

// ────────────────────────────────────────────────────────────────────────────
// API ENDPOINTS
// ────────────────────────────────────────────────────────────────────────────

export const API_ENDPOINTS = {
  // Auth
  LOGIN: '/api/v1/auth/login',
  LOGOUT: '/api/v1/auth/logout',
  REFRESH_TOKEN: '/api/v1/auth/refresh',
  ME: '/api/v1/users/me',

  // Members
  MEMBERS: '/api/v1/members',
  MEMBERS_DETAIL: (id: string | number) => `/api/v1/members/${id}`,
  MEMBERS_DIET_PLAN: (id: string | number) => `/api/v1/members/${id}/diet-plan`,
  MEMBERS_DIET_LOG: (id: string | number) => `/api/v1/members/${id}/diet-log`,

  // Attendance
  ATTENDANCE: '/api/v1/attendance',
  ATTENDANCE_LIVE: '/api/v1/attendance/live',
  ATTENDANCE_HISTORY: '/api/v1/attendance/history',
  ATTENDANCE_QR_GENERATE: '/api/v1/attendance/qr/generate',
  ATTENDANCE_STREAK: (id: string | number) => `/api/v1/attendance/streak/${id}`,

  // Payments
  PAYMENTS: '/api/v1/payments',
  PAYMENTS_DETAIL: (id: string | number) => `/api/v1/payments/${id}`,
  SUBSCRIPTION_PLANS: '/api/v1/subscription-plans',

  // Classes
  CLASSES: '/api/v1/classes',
  CLASSES_DETAIL: (id: string | number) => `/api/v1/classes/${id}`,
  CLASS_BOOKINGS: '/api/v1/class-bookings',

  // Trainers
  TRAINERS: '/api/v1/trainers',
  TRAINERS_DETAIL: (id: string | number) => `/api/v1/trainers/${id}`,
  TRAINER_ASSIGN: (trainerId: string | number, memberId: string | number) =>
    `/api/v1/trainers/${trainerId}/assign/${memberId}`,

  // Communications
  COMM_RULES: '/api/v1/communications/rules',
  COMM_RULES_DETAIL: (id: string | number) => `/api/v1/communications/rules/${id}`,
  COMM_RULES_TEST: (id: string | number) => `/api/v1/communications/rules/${id}/test`,
  COMM_LOGS: '/api/v1/communications/logs',
  COMM_SEND: '/api/v1/communications/send',
  COMM_TEMPLATES: '/api/v1/communications/templates',

  // Analytics
  ANALYTICS_REVENUE: '/api/v1/analytics/revenue',
  ANALYTICS_ATTENDANCE: '/api/v1/analytics/attendance',
  ANALYTICS_MEMBERSHIP: '/api/v1/analytics/membership',
  ANALYTICS_RETENTION: '/api/v1/analytics/retention',
  ANALYTICS_CLASSES: '/api/v1/analytics/classes',
  ANALYTICS_TRAINERS: '/api/v1/analytics/trainers',
  ANALYTICS_AT_RISK: '/api/v1/analytics/at-risk',

  // Settings
  SETTINGS: '/api/v1/settings',
  SETTINGS_LOGO: '/api/v1/settings/logo',

  // Users & Roles
  USERS: '/api/v1/users',
  USERS_DETAIL: (id: string | number) => `/api/v1/users/${id}`,
  USERS_RESET_PASSWORD: (id: string | number) => `/api/v1/users/${id}/reset-password`,
  USERS_CHANGE_PASSWORD: '/api/v1/users/me/password',
  AUDIT_LOG: '/api/v1/audit-log',

  // Notifications
  NOTIFICATIONS: '/api/v1/notifications',
  NOTIFICATIONS_READ: (id: string | number) => `/api/v1/notifications/${id}/read`,
} as const;

// ────────────────────────────────────────────────────────────────────────────
// UI STRING KEYS (used for i18n translation lookup)
// All actual display text pulled from translation JSON via i18n.t(key)
// ────────────────────────────────────────────────────────────────────────────

export const UI_STRINGS = {
  // ── Common Actions ──
  SAVE: 'save',
  CANCEL: 'cancel',
  DELETE: 'delete',
  EDIT: 'edit',
  CREATE: 'create',
  REMOVE: 'remove',
  ADD: 'add',
  CLOSE: 'close',
  NEXT: 'next',
  PREVIOUS: 'previous',
  SUBMIT: 'submit',
  CONFIRM: 'confirm',
  CONFIRM_DELETE: 'confirm_delete',

  // ── Status & Loading ──
  LOADING: 'loading',
  SAVING: 'saving',
  SUBMITTING: 'submitting',
  LOADING_DATA: 'loading_data',
  PLEASE_WAIT: 'please_wait',

  // ── Success Messages ──
  SUCCESS: 'success',
  SAVED_SUCCESSFULLY: 'saved_successfully',
  CREATED_SUCCESSFULLY: 'created_successfully',
  DELETED_SUCCESSFULLY: 'deleted_successfully',
  UPDATED_SUCCESSFULLY: 'updated_successfully',

  // ── Error Messages ──
  ERROR: 'error',
  ERROR_GENERIC: 'error_something_went_wrong',
  ERROR_RETRY: 'error_please_try_again',
  ERROR_REQUIRED_FIELD: 'error_field_required',
  ERROR_INVALID_EMAIL: 'error_invalid_email',
  ERROR_INVALID_PHONE: 'error_invalid_phone',
  ERROR_NETWORK: 'error_network_issue',
  ERROR_UNAUTHORIZED: 'error_unauthorized_access',
  ERROR_FORBIDDEN: 'error_forbidden_access',
  ERROR_NOT_FOUND: 'error_not_found',
  ERROR_SERVER: 'error_server_error',

  // ── Empty States ──
  NO_DATA: 'no_data',
  NO_RECORDS_FOUND: 'no_records_found',
  NO_RESULTS: 'no_results',
  TRY_ADJUSTING_FILTERS: 'try_adjusting_filters',
  EMPTY_STATE: 'empty_state',

  // ── Buttons (Specific Actions) ──
  BTN_SIGN_IN: 'sign_in',
  BTN_SIGN_OUT: 'sign_out',
  BTN_SIGN_UP: 'sign_up',
  BTN_LOGIN: 'login',
  BTN_LOGOUT: 'logout',
  BTN_REGISTER: 'register',
  BTN_RENEW_NOW: 'renew_now',
  BTN_PAY_NOW: 'pay_now',
  BTN_BOOK_CLASS: 'book_class',
  BTN_SEND_MESSAGE: 'send_message',
  BTN_SEND_WHATSAPP: 'send_whatsapp',
  BTN_SEND_EMAIL: 'send_email',
  BTN_TEST_SEND: 'test_send',
  BTN_EXPORT_CSV: 'export_csv',
  BTN_IMPORT_FILE: 'import_file',
  BTN_VIEW_DETAILS: 'view_details',
  BTN_VIEW_MORE: 'view_more',
  BTN_APPLY_FILTERS: 'apply_filters',
  BTN_CLEAR_FILTERS: 'clear_filters',

  // ── Navigation & Sections ──
  HOME: 'home',
  DASHBOARD: 'dashboard',
  MEMBERS: 'members',
  CLASSES: 'classes',
  PAYMENTS: 'payments',
  SETTINGS: 'settings',
  COMMUNICATIONS: 'communications',
  ANALYTICS: 'analytics',
  TRAINERS: 'trainers',
  USERS: 'users',
  NOTIFICATIONS: 'notifications',
  PROFILE: 'profile',
  ACCOUNT: 'account',

  // ── User Roles ──
  ROLE_SUPER_ADMIN: 'role_super_admin',
  ROLE_ADMIN: 'role_admin',
  ROLE_TRAINER: 'role_trainer',
  ROLE_RECEPTIONIST: 'role_receptionist',
  ROLE_MEMBER: 'role_member',

  // ── Membership & Billing ──
  MEMBERSHIP: 'membership',
  MEMBERSHIP_STATUS: 'membership_status',
  MEMBERSHIP_EXPIRES: 'membership_expires',
  MEMBERSHIP_EXPIRED: 'membership_expired',
  MEMBERSHIP_ACTIVE: 'membership_active',
  MEMBERSHIP_EXPIRING_SOON: 'membership_expiring_soon',
  DAYS_LEFT: 'days_left',
  RENEW_MEMBERSHIP: 'renew_membership',
  SUBSCRIPTION_PLAN: 'subscription_plan',
  PRICE: 'price',
  DURATION: 'duration',
  DURATION_DAYS: 'duration_days',
  PAYMENT_DUE: 'payment_due',
  PAYMENT_HISTORY: 'payment_history',
  INVOICE: 'invoice',
  TAX: 'tax',
  GST: 'gst',

  // ── Attendance ──
  ATTENDANCE: 'attendance',
  CHECK_IN: 'check_in',
  CHECK_OUT: 'check_out',
  ATTENDANCE_STREAK: 'attendance_streak',
  LAST_CHECK_IN: 'last_check_in',
  ABSENT: 'absent',
  PRESENT: 'present',

  // ── Analytics & KPIs ──
  REVENUE: 'revenue',
  ACTIVE_MEMBERS: 'active_members',
  NEW_MEMBERS: 'new_members',
  CHURN_RATE: 'churn_rate',
  PEAK_HOURS: 'peak_hours',
  AT_RISK_MEMBERS: 'at_risk_members',
  ATTENDANCE_HEATMAP: 'attendance_heatmap',
  CLASS_POPULARITY: 'class_popularity',
  TOP_CLASSES: 'top_classes',

  // ── Communications ──
  RULES: 'rules',
  TEMPLATES: 'templates',
  DELIVERY_LOG: 'delivery_log',
  CHANNEL: 'channel',
  STATUS: 'status',
  SENT: 'sent',
  FAILED: 'failed',
  PENDING: 'pending',
  AUTOMATION_RULES: 'automation_rules',
  CREATE_RULE: 'create_rule',
  TRIGGER_TYPE: 'trigger_type',
  TRIGGER_VALUE: 'trigger_value',

  // ── Settings ──
  GYM_NAME: 'gym_name',
  GYM_LOGO: 'gym_logo',
  ADDRESS: 'address',
  PHONE: 'phone',
  EMAIL: 'email',
  TIMEZONE: 'timezone',
  CURRENCY: 'currency',
  OPERATING_HOURS: 'operating_hours',
  BIOMETRICS_SETTINGS: 'biometrics_settings',
  QR_ROTATION_TTL: 'qr_rotation_ttl',
  SESSION_TIMEOUT: 'session_timeout',
  IP_ALLOWLIST: 'ip_allowlist',

  // ── Language & Localization ──
  LANGUAGE: 'language',
  SELECT_LANGUAGE: 'select_language',
  ENGLISH: 'english',
  HINDI: 'hindi',
  MARATHI: 'marathi',
  URDU: 'urdu',

  // ── Trainer Management ──
  TRAINER: 'trainer',
  TRAINER_PROFILE: 'trainer_profile',
  SPECIALIZATION: 'specialization',
  ASSIGNED_MEMBERS: 'assigned_members',
  ASSIGN_TRAINER: 'assign_trainer',
  SESSION_HISTORY: 'session_history',

  // ── Nutrition ──
  NUTRITION: 'nutrition',
  DIET_PLAN: 'diet_plan',
  DAILY_CALORIES: 'daily_calories',
  MACROS: 'macros',
  PROTEIN: 'protein',
  CARBS: 'carbs',
  FAT: 'fat',
  MEAL: 'meal',
  LOG_MEAL: 'log_meal',
  WEEKLY_SUMMARY: 'weekly_summary',

  // ── Validation & Confirmations ──
  CONFIRM_DELETE_MEMBER: 'confirm_delete_member',
  CONFIRM_DELETE_PAYMENT: 'confirm_delete_payment',
  UNSAVED_CHANGES: 'unsaved_changes',
  LEAVE_PAGE_CONFIRMATION: 'leave_page_confirmation',

  // ── Date & Time ──
  DATE: 'date',
  TIME: 'time',
  FROM_DATE: 'from_date',
  TO_DATE: 'to_date',
  START_DATE: 'start_date',
  END_DATE: 'end_date',
  CREATED_AT: 'created_at',
  UPDATED_AT: 'updated_at',
  TODAY: 'today',
  YESTERDAY: 'yesterday',
  THIS_MONTH: 'this_month',
  LAST_MONTH: 'last_month',

  // ── Table & List Headers ──
  NAME: 'name',
  EMAIL_ADDRESS: 'email_address',
  PHONE_NUMBER: 'phone_number',
  ACTION: 'action',
  ACTIONS: 'actions',
  STATUS_LABEL: 'status',
  DATE_LABEL: 'date',
  AMOUNT: 'amount',
  MEMBER: 'member',
  CLASS_NAME: 'class_name',

  // ── Form Labels ──
  FULL_NAME: 'full_name',
  FIRST_NAME: 'first_name',
  LAST_NAME: 'last_name',
  PASSWORD: 'password',
  CONFIRM_PASSWORD: 'confirm_password',
  NEW_PASSWORD: 'new_password',
  CURRENT_PASSWORD: 'current_password',
  REMEMBER_ME: 'remember_me',
  FORGOT_PASSWORD: 'forgot_password',
  RESET_PASSWORD: 'reset_password',

  // ── Notifications ──
  NOTIFICATION: 'notification',
  NO_NEW_NOTIFICATIONS: 'no_new_notifications',
  MARK_AS_READ: 'mark_as_read',
  MARK_ALL_AS_READ: 'mark_all_as_read',
} as const;

// ────────────────────────────────────────────────────────────────────────────
// COLOR PALETTE (Design System)
// ────────────────────────────────────────────────────────────────────────────

export const COLORS = {
  // Primary Backgrounds
  BG_PRIMARY: '#0B0F19', // Dark Obsidian
  BG_SECONDARY: '#121824', // Sleek Slate
  BG_ELEVATED: '#1E2640', // Elevated Charcoal

  // Accents & CTAs
  ACCENT_VOLT: '#CCFF00', // Neon Volt (primary accent)
  ACCENT_CYAN: '#00E5FF', // Electric Cyan (secondary accent)

  // States
  STATE_SUCCESS: '#22C55E', // Green
  STATE_WARNING: '#EAB308', // Yellow
  STATE_ERROR: '#EF4444', // Red
  STATE_INFO: '#3B82F6', // Blue

  // Text
  TEXT_PRIMARY: '#F0F2F8', // Light text
  TEXT_SECONDARY: '#8B93A8', // Muted text
  TEXT_MUTED: '#6B7280', // Even more muted

  // Borders
  BORDER_DEFAULT: 'rgba(240, 242, 248, 0.12)',
  BORDER_SUBTLE: 'rgba(240, 242, 248, 0.06)',

  // Semantic
  DANGER: '#EF4444',
  SUCCESS: '#22C55E',
  WARNING: '#EAB308',
  INFO: '#3B82F6',
} as const;

// ────────────────────────────────────────────────────────────────────────────
// TIMEZONE & LOCALE OPTIONS
// ────────────────────────────────────────────────────────────────────────────

export const TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'India Standard Time (IST)' },
  { value: 'Asia/Kathmandu', label: 'Nepal Time (NPT)' },
  { value: 'Asia/Dhaka', label: 'Bangladesh Standard Time (BST)' },
  { value: 'Asia/Karachi', label: 'Pakistan Standard Time (PKT)' },
  { value: 'UTC', label: 'UTC' },
] as const;

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee' },
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
] as const;

export const LOCALE_CODES = {
  EN: 'en',
  HI: 'hi',
  MR: 'mr',
  UR: 'ur',
} as const;

export const LOCALE_LABELS = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  ur: 'اردو',
} as const;

// ────────────────────────────────────────────────────────────────────────────
// MEMBERSHIP & SUBSCRIPTION
// ────────────────────────────────────────────────────────────────────────────

export const MEMBERSHIP_STATUS = {
  ACTIVE: 'active',
  EXPIRED: 'expired',
  EXPIRING_SOON: 'expiring_soon',
  PAUSED: 'paused',
  CANCELLED: 'cancelled',
} as const;

export const TRIGGER_TYPES = {
  EXPIRY_DAYS: 'expiry_days',
  ATTENDANCE_GAP: 'attendance_gap',
  BIRTHDAY: 'birthday',
  MANUAL: 'manual',
} as const;

export const CHANNELS = {
  WHATSAPP: 'whatsapp',
  PUSH: 'push',
  EMAIL: 'email',
  SMS: 'sms',
} as const;

export const COMMUNICATION_STATUS = {
  SENT: 'sent',
  FAILED: 'failed',
  PENDING: 'pending',
} as const;

export const USER_ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  TRAINER: 'trainer',
  RECEPTIONIST: 'receptionist',
  MEMBER: 'member',
} as const;

// ────────────────────────────────────────────────────────────────────────────
// REGEX PATTERNS (Validation)
// ────────────────────────────────────────────────────────────────────────────

export const REGEX_PATTERNS = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE_10_DIGIT: /^\d{10}$/,
  PHONE_WITH_COUNTRY: /^\+?\d{1,3}?\d{9,14}$/,
  GSTIN: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
  ALPHANUMERIC: /^[a-zA-Z0-9]+$/,
  STRONG_PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
} as const;

// ────────────────────────────────────────────────────────────────────────────
// FEATURE FLAGS & FEATURE MANAGEMENT
// ────────────────────────────────────────────────────────────────────────────

export const FEATURES = {
  ENABLE_WHATSAPP: true,
  ENABLE_EMAIL: true,
  ENABLE_PUSH_NOTIFICATIONS: true,
  ENABLE_SMS: false, // Not yet implemented
  ENABLE_BIOMETRIC_SYNC: true,
  ENABLE_NUTRITION_TRACKING: true,
  ENABLE_TRAINER_ASSIGNMENTS: true,
} as const;

// ────────────────────────────────────────────────────────────────────────────
// PAGINATION HELPERS
// ────────────────────────────────────────────────────────────────────────────

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 20,
  PAGE_SIZE_OPTIONS: [10, 20, 50, 100],
} as const;

// ────────────────────────────────────────────────────────────────────────────
// ANIMATION & UI TIMINGS
// ────────────────────────────────────────────────────────────────────────────

export const TIMINGS = {
  TOAST_DURATION_MS: 4000,
  MODAL_TRANSITION_MS: 300,
  FOCUS_RING_WIDTH: 2,
  FOCUS_RING_OFFSET: 2,
} as const;

// ────────────────────────────────────────────────────────────────────────────
// EXPORT ALL GROUPED
// ────────────────────────────────────────────────────────────────────────────

export const CONSTANTS = {
  APP_CONFIG,
  API_ENDPOINTS,
  UI_STRINGS,
  COLORS,
  TIMEZONES,
  CURRENCIES,
  LOCALE_CODES,
  LOCALE_LABELS,
  MEMBERSHIP_STATUS,
  TRIGGER_TYPES,
  CHANNELS,
  COMMUNICATION_STATUS,
  USER_ROLES,
  REGEX_PATTERNS,
  FEATURES,
  PAGINATION,
  TIMINGS,
} as const;

export default CONSTANTS;

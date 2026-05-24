/**
 * PulseFit system-wide static constants
 * Single source of truth for UI, business rules, and gateway configurations.
 */

export const APP_CONSTANTS = {
  // ── Pagination Defaults ──
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 20,

  // ── Localization & Currency Defaults ──
  DEFAULT_CURRENCY: 'INR',
  DEFAULT_LOCALE: 'en-IN',
  LOCALES: {
    en: 'English',
    hi: 'हिन्दी (Hindi)',
    mr: 'मराठी (Marathi)',
    ur: 'اردو (Urdu)',
  },

  // ── Biometrics & Security ──
  QR_REFRESH_INTERVAL_MS: 14000, // Refresh 1s before 15s expiration
  QR_ROTATION_TTL_SECONDS: 15,
  SESSION_AUTH_CHECK_INTERVAL_MS: 30000,

  // ── Webhook & Simulators ──
  MOCK_PAYMENT_METHOD: 'upi',
  MOCK_PAYMENT_GATEWAY: 'razorpay',
  MOCK_PAYMENT_CURRENCY: 'INR',

  // ── Taxes & Invoicing ──
  GST_RATE_PERCENT: 18,
  CGST_RATE_PERCENT: 9,
  SGST_RATE_PERCENT: 9,

  // ── Clinical & Spinal Alert Thresholds ──
  MAX_HEALTH_NOTES_PREVIEW_LENGTH: 120,
} as const;

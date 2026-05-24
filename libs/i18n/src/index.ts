import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';
import ur from './locales/ur.json';

export type SupportedLocale = 'en' | 'hi' | 'mr' | 'ur';

/** Languages that require RTL layout */
export const RTL_LOCALES: SupportedLocale[] = ['ur'];

export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  en: 'English',
  hi: 'हिंदी',
  mr: 'मराठी',
  ur: 'اردو',
};

export function isRTL(locale: SupportedLocale): boolean {
  return RTL_LOCALES.includes(locale);
}

/**
 * Apply the locale to the document root.
 * Sets lang + dir attributes — Tailwind's `rtl:` variants activate automatically.
 */
export function applyLocaleToDOM(locale: SupportedLocale): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRTL(locale) ? 'rtl' : 'ltr';
  }
}

// ── i18next initialization ────────────────────────────────────────────────────
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, hi: { translation: hi }, mr: { translation: mr }, ur: { translation: ur } },
    fallbackLng: 'en',
    supportedLngs: ['en', 'hi', 'mr', 'ur'],
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'pulsefit_locale',
    },
  });

i18n.on('languageChanged', (lng) => {
  applyLocaleToDOM(lng as SupportedLocale);
});

// Apply on first load
if (typeof document !== 'undefined') {
  applyLocaleToDOM((i18n.language as SupportedLocale) ?? 'en');
}

export { i18n };
export default i18n;

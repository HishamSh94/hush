// The website's language: English or Arabic. Inside a room it is the room's language (the leader
// picks it), so the TV and every phone show the same one. Before joining, it is the phone's own.
//
// Each screen keeps its texts next to it:
//   const TEXT = texts({ title: 'Pick a game', players: (n: number) => `${n} players` },
//                      { title: 'اختر لعبة', players: (n) => arCount(n, 'لاعب واحد', 'لاعبان', 'لاعبين', 'لاعبًا') });
//   const t = useTexts(TEXT);   …   <h2>{t.title}</h2>
// The Arabic list must have exactly the same entries as the English one (TypeScript checks it).
import { createContext, useContext, useLayoutEffect } from 'react';
import { isRoomLanguage, type RoomLanguage } from '@hush/shared';

const LanguageContext = createContext<RoomLanguage>('en');

/** Wrap the app in this; every screen and game below reads the language from it. */
export const LanguageProvider = LanguageContext.Provider;

export function useLanguage(): RoomLanguage {
  return useContext(LanguageContext);
}

export type Texts<T> = Readonly<Record<RoomLanguage, T>>;

/** A screen's texts in English and Arabic. */
export function texts<T>(en: T, ar: NoInfer<T>): Texts<T> {
  return { en, ar };
}

/** The texts in the language of the room (or of the phone, before joining). */
export function useTexts<T>(all: Texts<T>): T {
  return all[useLanguage()];
}

/**
 * Counting in Arabic: 1 → `one`, 2 → `two`, 3–10 → "n few", 11 and up → "n many".
 * E.g. arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة').
 */
export function arCount(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  const mod = n % 100;
  if (mod >= 3 && mod <= 10) return `${n.toLocaleString('en')} ${few}`;
  return `${n.toLocaleString('en')} ${many}`;
}

/** Puts the language on the page: Arabic reads right-to-left (the whole layout mirrors). */
export function usePageLanguage(language: RoomLanguage) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.lang = language;
    html.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);
}

const LANGUAGE_KEY = 'hush.language';

/** This device's language when not in a room: the one picked here before, else the phone's own setting. */
export function deviceLanguage(): RoomLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (isRoomLanguage(saved)) return saved;
  } catch {
    /* private browsing */
  }
  // The phone's first (main) language: Arabic → Arabic, anything else → English.
  const main = typeof navigator === 'undefined' ? '' : (navigator.languages?.[0] ?? navigator.language ?? '');
  return /^ar\b/i.test(main) ? 'ar' : 'en';
}

export function saveDeviceLanguage(language: RoomLanguage) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    /* private browsing: fine */
  }
}

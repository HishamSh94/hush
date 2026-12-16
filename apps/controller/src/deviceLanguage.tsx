// The phone's own language, used outside a room (home, join form, about page). Inside a room the
// room's language wins. The switch in the footer changes it and remembers it on this phone.
import { useSyncExternalStore, type ReactNode } from 'react';
import type { RoomLanguage } from '@hush/shared';
import { LanguageProvider, deviceLanguage, saveDeviceLanguage, usePageLanguage } from '@hush/sdk/language';

let current: RoomLanguage = deviceLanguage();
const listeners = new Set<() => void>();

export function setDeviceLanguage(language: RoomLanguage) {
  current = language;
  saveDeviceLanguage(language);
  for (const listener of listeners) listener();
}

export function useDeviceLanguage(): RoomLanguage {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

/** Pages outside a room: shown in the phone's own language. */
export function InDeviceLanguage({ children }: { children: ReactNode }) {
  const language = useDeviceLanguage();
  usePageLanguage(language);
  return <LanguageProvider value={language}>{children}</LanguageProvider>;
}

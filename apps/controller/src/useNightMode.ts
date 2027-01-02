import { useEffect } from 'react';
import { phoneApp } from '@hush/sdk/phone-app';

/** Switches the whole page to night colours (see :root[data-theme='night'] in @hush/theme). */
export function useNightMode(night: boolean) {
  useEffect(() => {
    document.documentElement.dataset.theme = night ? 'night' : 'day';
    // The phone's status bar colour follows too.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#0f1a3d' : '#2857e0');
    phoneApp()?.night?.(night);
  }, [night]);
}

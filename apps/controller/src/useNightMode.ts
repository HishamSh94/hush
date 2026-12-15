import { useEffect } from 'react';

/** Switches the whole page to night colours (see :root[data-theme='night'] in @hush/theme). */
export function useNightMode(night: boolean) {
  useEffect(() => {
    document.documentElement.dataset.theme = night ? 'night' : 'day';
    // The phone's status bar colour follows too.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#1a1238' : '#fff1cc');
  }, [night]);
}

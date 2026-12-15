import { useEffect } from 'react';

/** Switches the whole page to night colours (see :root[data-theme='night'] in @hush/theme). */
export function useNightMode(night: boolean) {
  useEffect(() => {
    document.documentElement.dataset.theme = night ? 'night' : 'day';
  }, [night]);
}

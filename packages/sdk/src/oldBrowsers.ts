// Small things that browsers from before 2022 don't know: a TV's or an old phone's built-in browser can be that old.
// Imported first by the phone page and the TV page.

/** The last, or another, item counted from the end (Chrome 92). */
function at<T>(this: ArrayLike<T>, index: number): T | undefined {
  const n = Math.trunc(index) || 0;
  return this[n < 0 ? this.length + n : n];
}

/** A signal that gives up after `ms` (Chrome 103). Without it, every request would count as "no internet". */
function timeout(ms: number): AbortSignal {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), ms);
  return stop.signal;
}

export function helpOldBrowsers(array: object = Array.prototype, string: object = String.prototype, signal: object | undefined = globalThis.AbortSignal) {
  const add = (to: object, name: string, value: unknown) => {
    if (!(name in to)) Object.defineProperty(to, name, { value, configurable: true, writable: true });
  };
  add(array, 'at', at);
  add(string, 'at', at);
  if (signal) add(signal, 'timeout', timeout);
}

helpOldBrowsers();

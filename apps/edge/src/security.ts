// Security helpers for the Cloudflare server: headers for its answers, who may call it, size limits for what comes
// in, and the watch that logs suspicious things and emails the owner when they keep happening.
// The website's own pages get their headers from scripts/build-web.mjs (_headers).

/** On every answer of the server's own code (/auth/, /rooms/). These are data, never pages to put in a frame. */
const HEADERS: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Nothing may load or run; the statistics page only needs its own styles.
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

export function withSecurityHeaders(response: Response): Response {
  if (response.status === 101) return response; // a WebSocket: no page, and it can't be copied
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(HEADERS)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** Only our own pages may call the server (and, at home, pages on this computer or Wi-Fi). */
export function originAllowed(request: Request, url: URL): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // not a browser, or a plain page visit; POSTs to /auth/ must have one (accounts.ts)
  try {
    const from = new URL(origin);
    if (from.origin === url.origin) return true;
    const local = (host: string) => host === 'localhost' || /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d{1,3}){1,3}$/.test(host);
    return local(url.hostname) && local(from.hostname);
  } catch {
    return false;
  }
}

/** Lets the page that asked read the answer (call only after originAllowed). Never "*". */
export function cors(request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  const origin = request.headers.get('Origin');
  if (origin) headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Vary', 'Origin');
  return new Response(response.body, { status: response.status, headers });
}

/** The text of a request, or null when it is longer than `max` bytes (reading stops there). */
export async function readSmall(request: Request, max: number): Promise<string | null> {
  if (Number(request.headers.get('Content-Length') ?? 0) > max) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let [text, size] = ['', 0];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/**
 * Who a request counts for. An IPv6 home has billions of addresses that start the same: the first half is the home,
 * so changing the rest doesn't give fresh tries.
 */
export function networkOf(address: string): string {
  if (!address.includes(':')) return address;
  const [head = '', tail] = address.toLowerCase().split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const gap = tail === undefined ? [] : Array<string>(Math.max(0, 8 - start.length - end.length)).fill('0');
  return [...start, ...gap, ...end].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':');
}

// ---------- The watch ----------

/** What we look out for, and how many in one hour make an email to the owner (null: only in the log). */
export const WATCHED = {
  'wrong password': 50,
  'account locked after too many wrong passwords': 5,
  'wrong code': 40,
  'request from another website': 30,
  'too many requests': 20,
  'server error': 5,
  'email could not be sent': 5,
  'password changed': null,
  'two-step sign-in changed': null,
  'account deleted': null,
} as const;
export type Watched = keyof typeof WATCHED;

/** At most one email about the same thing in this time. */
export const ALERT_PAUSE_MS = 6 * 3_600_000;

export interface WatchDeps {
  /** Counts one more and says how many there are in this period. */
  count(key: string, periodMs: number): Promise<number>;
  /** Emails the owner; null = no email here. */
  alert: ((subject: string, text: string) => Promise<void>) | null;
}

/**
 * Logs something suspicious, and emails the owner when it keeps happening.
 * `who` must be a fingerprint: never an email address, a password, a code or a name.
 * It never throws: watching must not get in the way of signing in.
 */
export async function watch(deps: WatchDeps, what: Watched, who = ''): Promise<void> {
  console.warn(`[security] ${what}${who ? ` (${who})` : ''}`);
  const many = WATCHED[what];
  if (many === null) return;
  try {
    const count = await deps.count(`watch:${what}`, 3_600_000);
    if (count < many || !deps.alert) return;
    if ((await deps.count(`alert:${what}`, ALERT_PAUSE_MS)) !== 1) return;
    await deps.alert(
      `Hush Party security: ${what}`,
      `This happened at least ${count} times in one hour: ${what}.\n\n` +
        'The protections are working (tries are limited and refused). Look at the log if you want to know more:\n' +
        'Cloudflare > Workers & Pages > hushparty > Observability, search for "[security]".\n\n' +
        'You get at most one email about the same thing every 6 hours.\n',
    );
  } catch (error) {
    console.error('[security] the watch failed:', error instanceof Error ? error.message : 'failed');
  }
}

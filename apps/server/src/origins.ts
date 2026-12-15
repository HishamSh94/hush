// Which websites may use the game server from a browser.
// Online, ALLOWED_ORIGINS lists them (e.g. "https://hushparty.app,https://www.hushparty.app").
// At home it's not set, and any page on the home network may connect.

/** The list from the ALLOWED_ORIGINS setting, or null (= allow all, at home). */
export function parseAllowedOrigins(setting: string | undefined): string[] | null {
  const list = (setting ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);
  return list.length ? list : null;
}

/**
 * The value for the Access-Control-Allow-Origin header: the page's own origin when allowed,
 * otherwise our main site (so the browser refuses the answer for any other website).
 */
export function allowOriginFor(requestOrigin: string | null, allowed: string[] | null): string {
  if (!allowed) return requestOrigin || '*';
  const origin = (requestOrigin ?? '').toLowerCase();
  return allowed.includes(origin) ? origin : allowed[0]!;
}

// Sends crashes from the phone and TV pages to Sentry (format: @hush/shared errorReport.ts).
// Off at home (npm run dev) and while SENTRY_DSN is empty.
import { ReportLimiter, SENTRY_DSN_WEB, buildEnvelope, parseDsn, type ReportApp, type ReportLevel, type SentryTarget } from '@hush/shared';

let app: ReportApp | null = null;
let target: SentryTarget | null = null;
/** At most 10 reports per page visit, each problem once. */
const limiter = new ReportLimiter(10);

/** Call once at start-up. `enabled`: only on the real website (import.meta.env.PROD). */
export function startErrorReporting(which: ReportApp, enabled: boolean) {
  if (!enabled || app) return;
  target = parseDsn(SENTRY_DSN_WEB);
  if (!target) return;
  app = which;
  addEventListener('error', (event) => {
    // "Script error." with no details comes from other sites' scripts: nothing to learn from it.
    if (!event.error && /^Script error\.?$/.test(event.message)) return;
    reportProblem(event.error ?? event.message);
  });
  addEventListener('unhandledrejection', (event) => reportProblem(event.reason));
}

/**
 * Report a crash (an Error) or, with level 'warning', something that went wrong without crashing
 * (e.g. "a phone had to recover its seat"). Never put names or answers in it.
 */
export function reportProblem(error: unknown, level: ReportLevel = 'error', tags?: Record<string, string>) {
  if (!target || !app) return;
  const input = { app, level, error, where: location.pathname, tags, userAgent: navigator.userAgent };
  if (!limiter.allow(input)) return;
  try {
    // A plain-text POST needs no permission check from Sentry's side; keepalive lets it finish as the page closes.
    void fetch(target.url, { method: 'POST', body: buildEnvelope(target, input), mode: 'no-cors', keepalive: true }).catch(() => {});
  } catch {
    /* reporting must never break the game */
  }
}

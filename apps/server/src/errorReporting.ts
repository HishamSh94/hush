// Sends server crashes, and games whose rules crashed, to Sentry (format: @hush/shared errorReport.ts).
// Only on the real server (Render sets RENDER=true) and only when SENTRY_DSN is filled in.
import { ReportLimiter, SENTRY_DSN_SERVER, buildEnvelope, parseDsn, type ReportLevel } from '@hush/shared';

const target = process.env.RENDER ? parseDsn(SENTRY_DSN_SERVER) : null;
/** At most 50 reports an hour, each problem once an hour. */
let limiter = new ReportLimiter(50);
setInterval(() => (limiter = new ReportLimiter(50)), 60 * 60 * 1000).unref();

/** Report a problem. Resolves when sent (or at once when reporting is off); never throws. */
export async function reportServerProblem(
  error: unknown,
  where: string,
  tags?: Record<string, string>,
  level: ReportLevel = 'error',
): Promise<void> {
  if (!target) return;
  const input = { app: 'server' as const, level, error, where, tags, release: process.env.RENDER_GIT_COMMIT };
  if (!limiter.allow(input)) return;
  try {
    await fetch(target.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: buildEnvelope(target, input),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    /* reporting must never break the server */
  }
}

/** A crash the server can't recover from: report it, then stop (Render starts a fresh server). */
export function reportCrashesThenExit() {
  const realExit = process.exit.bind(process);
  const fatal = (error: unknown) => {
    console.error('Server crashed:', error);
    const sent = reportServerProblem(error, 'server');
    // The game library (Colyseus) also listens for crashes and stops the server straight away:
    // hold any stop until the report is out (reportServerProblem gives up after 3 s).
    process.exit = ((code?: number) => void sent.finally(() => realExit(code))) as typeof process.exit;
    void sent.finally(() => realExit(1));
  };
  process.on('uncaughtException', fatal);
  process.on('unhandledRejection', fatal);
}

// Error reports in Sentry's format, built by hand (no Sentry library: the TV and phone pages stay small).
// Used by the phones, the TV (packages/sdk/src/errorReporting.ts) and the server (apps/server/src/errorReporting.ts).
//
// Privacy: a report holds the error, where in the code it happened, the page path (room code removed),
// the app (phone / tv / server) and the browser type. Never player names, answers or IP addresses.

/**
 * Where reports go: the Sentry projects' addresses ("DSN"), data stored in the EU.
 * Not secrets: Sentry designs them to be public, they only allow sending reports.
 * Empty = reporting is off.
 */
/** Phones and the TV (Sentry project hush-party-web). */
export const SENTRY_DSN_WEB = 'https://74945742f9d17ac6cced07e0e2f72e38@o4512611855499264.ingest.de.sentry.io/4512611875553360';
/** The game server (Sentry project hush-party-server). */
export const SENTRY_DSN_SERVER = 'https://1830a85e44d000324fa73293e60ed1a5@o4512611855499264.ingest.de.sentry.io/4512611875684432';

export type ReportApp = 'phone' | 'tv' | 'server';
export type ReportLevel = 'error' | 'warning';

export interface SentryTarget {
  /** Where reports are posted. */
  url: string;
  dsn: string;
}

/** "https://KEY@o123.ingest.de.sentry.io/456" -> where to post reports. Null if the address is not valid. */
export function parseDsn(dsn: string): SentryTarget | null {
  const match = /^(https?):\/\/([a-z0-9]+)@([^/]+)\/(\d+)$/i.exec(dsn.trim());
  if (!match) return null;
  const [, scheme, key, host, project] = match;
  return { url: `${scheme}://${host}/api/${project}/envelope/?sentry_version=7&sentry_key=${key}`, dsn: dsn.trim() };
}

export interface StackFrame {
  function: string;
  filename: string;
  lineno?: number;
  colno?: number;
  in_app: boolean;
}

/**
 * Reads a JavaScript stack trace (Chrome/Node "at fn (file:1:2)" and Safari/Firefox "fn@file:1:2").
 * Sentry wants the oldest call first.
 */
export function parseStack(stack: string | undefined): StackFrame[] {
  if (!stack) return [];
  const frames: StackFrame[] = [];
  for (const line of stack.split('\n')) {
    const chrome = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/.exec(line);
    const safari = /^\s*(.*?)@(.+?):(\d+):(\d+)\s*$/.exec(line);
    const m = chrome ?? safari;
    if (!m) continue;
    const filename = m[2]!;
    frames.push({
      function: m[1] || '?',
      filename,
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: !/node_modules|^node:|^internal\//.test(filename),
    });
  }
  return frames.reverse().slice(-50);
}

/**
 * The ID that links one of the website's code files to its source map in Sentry, so a report shows our real code.
 * Worked out from the file's address: its name changes with its content (index-AbC123.js), so the page and
 * scripts/build-web.mjs get the same ID without storing it anywhere. Null for anything that is not our code file.
 */
export function codeFileId(address: string): string | null {
  const path = /^(?:https?:\/\/[^/]+)?(\/(?:tv\/)?files\/[^/?#]+\.js)$/.exec(address)?.[1];
  if (!path) return null;
  let hex = '';
  for (let part = 0; part < 4; part++) {
    let hash = 0x811c9dc5 ^ part;
    for (let i = 0; i < path.length; i++) hash = Math.imul(hash ^ path.charCodeAt(i), 0x01000193);
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
    hex += ((hash ^ (hash >>> 16)) >>> 0).toString(16).padStart(8, '0');
  }
  // Written as a standard (version 4) UUID.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}

/** Room codes in page paths (/j/ABCD) are replaced, so reports from different rooms group together. */
export function cleanPath(path: string): string {
  return path.replace(/\/j\/[^/?#]+/i, '/j/CODE');
}

export interface ReportInput {
  app: ReportApp;
  level?: ReportLevel;
  /** An error (thrown or rejected), or a short message for a warning. */
  error: unknown;
  /** The page path or server area, e.g. "/j/ABCD" or "game:stopwatch". */
  where?: string;
  /** Short extra facts (no personal data), e.g. { game: 'stopwatch' }. */
  tags?: Record<string, string>;
  userAgent?: string;
  release?: string;
  environment?: string;
  /** For tests. */
  eventId?: string;
  now?: number;
}

function randomId(): string {
  let id = '';
  for (let i = 0; i < 32; i++) id += Math.floor(Math.random() * 16).toString(16);
  return id;
}

/** One report as the text Sentry accepts (an "envelope": three JSON lines). */
export function buildEnvelope(target: SentryTarget, input: ReportInput): string {
  const eventId = input.eventId ?? randomId();
  const now = input.now ?? Date.now();
  const error = input.error;
  const isError = error instanceof Error;
  const type = isError ? error.name || 'Error' : 'Message';
  const value = (isError ? error.message : String(error)).slice(0, 500);

  const event: Record<string, unknown> = {
    event_id: eventId,
    timestamp: now / 1000,
    platform: input.app === 'server' ? 'node' : 'javascript',
    level: input.level ?? 'error',
    release: input.release,
    environment: input.environment ?? 'production',
    tags: { app: input.app, ...input.tags },
    // No user and no IP: Sentry must not store who sent it.
    user: { ip_address: null },
    ...(input.where ? { transaction: cleanPath(input.where) } : {}),
    ...(input.userAgent ? { request: { headers: { 'User-Agent': input.userAgent } } } : {}),
  };
  if (isError) {
    const frames = parseStack(error.stack);
    event.exception = { values: [{ type, value, ...(frames.length ? { stacktrace: { frames } } : {}) }] };
    const images = [...new Set(frames.map((frame) => frame.filename))].flatMap((file) => {
      const id = codeFileId(file);
      return id ? [{ type: 'sourcemap', code_file: file, debug_id: id }] : [];
    });
    if (images.length) event.debug_meta = { images };
  } else {
    event.message = { formatted: value };
  }

  return [
    JSON.stringify({ event_id: eventId, sent_at: new Date(now).toISOString(), dsn: target.dsn }),
    JSON.stringify({ type: 'event' }),
    JSON.stringify(event),
  ].join('\n');
}

/**
 * Keeps one page (or the server) from flooding the free plan: the same problem is sent once,
 * and at most `max` reports in all.
 */
export class ReportLimiter {
  private readonly seen = new Set<string>();
  private sent = 0;
  private readonly max: number;
  constructor(max: number) {
    this.max = max;
  }

  /** True if this report may be sent (and counts it). */
  allow(input: Pick<ReportInput, 'error' | 'where'>): boolean {
    const e = input.error;
    const key = `${e instanceof Error ? `${e.name}:${e.message}` : String(e)}@${input.where ?? ''}`;
    if (this.sent >= this.max || this.seen.has(key)) return false;
    this.seen.add(key);
    this.sent++;
    return true;
  }
}

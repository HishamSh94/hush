import { describe, expect, it } from 'vitest';
import { ReportLimiter, SENTRY_DSN_SERVER, SENTRY_DSN_WEB, buildEnvelope, cleanPath, codeFileId, parseDsn, parseStack } from './errorReport.ts';

const DSN = 'https://abc123@o42.ingest.de.sentry.io/7';

describe('error reports', () => {
  it('reads the Sentry address; rejects anything else', () => {
    expect(parseDsn(DSN)).toEqual({ url: 'https://o42.ingest.de.sentry.io/api/7/envelope/?sentry_version=7&sentry_key=abc123', dsn: DSN });
    expect(parseDsn('')).toBeNull();
    expect(parseDsn('not a dsn')).toBeNull();
    expect(parseDsn(SENTRY_DSN_WEB)).not.toBeNull();
    expect(parseDsn(SENTRY_DSN_SERVER)).not.toBeNull();
  });

  it('reads Chrome and Safari stack traces, oldest call first', () => {
    const chrome = 'TypeError: x is undefined\n    at show (https://hushparty.app/assets/index.js:1:200)\n    at https://hushparty.app/assets/index.js:3:40';
    expect(parseStack(chrome)).toEqual([
      { function: '?', filename: 'https://hushparty.app/assets/index.js', lineno: 3, colno: 40, in_app: true },
      { function: 'show', filename: 'https://hushparty.app/assets/index.js', lineno: 1, colno: 200, in_app: true },
    ]);
    expect(parseStack('show@https://hushparty.app/a.js:5:6')).toEqual([
      { function: 'show', filename: 'https://hushparty.app/a.js', lineno: 5, colno: 6, in_app: true },
    ]);
    expect(parseStack(undefined)).toEqual([]);
  });

  it('gives every code file of the website its own fixed ID', () => {
    const phone = codeFileId('https://hushparty.app/files/index-AbC123.js');
    expect(phone).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    // The build only knows the path; www is the same file; the TV's files are others.
    expect(codeFileId('/files/index-AbC123.js')).toBe(phone);
    expect(codeFileId('https://www.hushparty.app/files/index-AbC123.js')).toBe(phone);
    const others = ['/tv/files/index-AbC123.js', '/files/index-AbC124.js', '/files/Phone-AbC123.js'].map(codeFileId);
    expect(new Set([phone, ...others]).size).toBe(4);
    for (const not of ['https://hushparty.app/j/ABCD', '/files/index-AbC123.css', 'chrome-extension://x/files/a.js', '?']) {
      expect(codeFileId(not)).toBeNull();
    }
  });

  it('names the code files of a crash in the report, each once', () => {
    const file = 'https://hushparty.app/files/index-AbC123.js';
    const error = new TypeError('boom');
    error.stack = `TypeError: boom\n    at a (${file}:1:2)\n    at b (${file}:1:9)\n    at https://hushparty.app/j/ABCD:1:1`;
    const event = JSON.parse(buildEnvelope(parseDsn(DSN)!, { app: 'phone', error }).split('\n')[2]!);
    expect(event.debug_meta).toEqual({ images: [{ type: 'sourcemap', code_file: file, debug_id: codeFileId(file) }] });
  });

  it('removes room codes from page paths', () => {
    expect(cleanPath('/j/ABCD')).toBe('/j/CODE');
    expect(cleanPath('/tv/')).toBe('/tv/');
  });

  it('builds a report with the error, the app and no personal data', () => {
    const lines = buildEnvelope(parseDsn(DSN)!, {
      app: 'phone',
      error: new TypeError('boom'),
      where: '/j/WXYZ',
      tags: { game: 'stopwatch' },
      eventId: 'e'.repeat(32),
      now: 1_800_000_000_000,
    }).split('\n');
    expect(lines).toHaveLength(3);
    expect(JSON.parse(lines[0]!)).toMatchObject({ event_id: 'e'.repeat(32), dsn: DSN });
    expect(JSON.parse(lines[1]!)).toEqual({ type: 'event' });
    const event = JSON.parse(lines[2]!);
    expect(event).toMatchObject({
      level: 'error',
      platform: 'javascript',
      tags: { app: 'phone', game: 'stopwatch' },
      transaction: '/j/CODE',
      user: { ip_address: null },
    });
    expect(event.exception.values[0]).toMatchObject({ type: 'TypeError', value: 'boom' });
  });

  it('sends a warning as a message', () => {
    const event = JSON.parse(buildEnvelope(parseDsn(DSN)!, { app: 'tv', level: 'warning', error: 'Seat lost' }).split('\n')[2]!);
    expect(event).toMatchObject({ level: 'warning', message: { formatted: 'Seat lost' } });
  });

  it('sends the same problem once, and at most a few in all', () => {
    const limit = new ReportLimiter(2);
    expect(limit.allow({ error: new Error('a') })).toBe(true);
    expect(limit.allow({ error: new Error('a') })).toBe(false); // same again
    expect(limit.allow({ error: new Error('b') })).toBe(true);
    expect(limit.allow({ error: new Error('c') })).toBe(false); // over the limit
  });
});

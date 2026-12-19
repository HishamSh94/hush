import { describe, expect, it } from 'vitest';
import { cors, networkOf, originAllowed, readSmall, withSecurityHeaders } from './security.ts';

const at = (url: string, origin?: string) => {
  const request = new Request(url, origin ? { headers: { Origin: origin } } : {});
  return originAllowed(request, new URL(url));
};

describe('who may call the server', () => {
  it('our own pages, and nobody else', () => {
    expect(at('https://hushparty.app/auth/me', 'https://hushparty.app')).toBe(true);
    for (const other of ['https://evil.example', 'https://hushparty.app.evil.example', 'http://hushparty.app', 'https://evil-hushparty.app', 'null', 'http://localhost:5174', 'http://192.168.1.5']) {
      expect(at('https://hushparty.app/auth/me', other), other).toBe(false);
    }
  });

  it('at home, pages on this computer or Wi-Fi', () => {
    expect(at('http://localhost:8787/auth/me', 'http://localhost:5174')).toBe(true);
    expect(at('http://192.168.1.5:8787/auth/me', 'http://192.168.1.5:5174')).toBe(true);
    for (const other of ['https://evil.example', 'http://10.evil.example', 'http://192.168.1.5.evil.example']) {
      expect(at('http://localhost:8787/auth/me', other), other).toBe(false);
    }
  });

  it('never answers with "*"', () => {
    const url = 'https://hushparty.app/auth/me';
    expect(cors(new Request(url), new Response('')).headers.get('Access-Control-Allow-Origin')).toBeNull();
    const ours = new Request(url, { headers: { Origin: 'https://hushparty.app' } });
    expect(cors(ours, new Response('')).headers.get('Access-Control-Allow-Origin')).toBe('https://hushparty.app');
  });
});

it('puts the security headers on answers and keeps every cookie', () => {
  const answer = new Response('', { status: 302 });
  answer.headers.append('Set-Cookie', 'a=1');
  answer.headers.append('Set-Cookie', 'b=2');
  const safe = withSecurityHeaders(answer);
  expect(safe.status).toBe(302);
  expect(safe.headers.getSetCookie()).toEqual(['a=1', 'b=2']);
  expect(safe.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(safe.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
  expect(safe.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
});

it('reads small requests and gives up on big ones, also when they lie about their size', async () => {
  const post = (body: BodyInit, headers = {}) => new Request('https://x.co', { method: 'POST', body, headers, duplex: 'half' } as RequestInit);
  expect(await readSmall(post('مرحبا'), 100)).toBe('مرحبا');
  expect(await readSmall(post('x'.repeat(101)), 100)).toBeNull();
  const endless = new ReadableStream<Uint8Array>({ pull: (c) => c.enqueue(new Uint8Array(64)) });
  expect(await readSmall(post(endless), 1000)).toBeNull();
});

it('one IPv6 home is one network', () => {
  expect(networkOf('1.2.3.4')).toBe('1.2.3.4');
  expect(networkOf('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2');
  expect(networkOf('2001:0db8:0001:0002:bbbb:1:2:3')).toBe('2001:db8:1:2');
  expect(networkOf('2001:db8::1')).toBe('2001:db8:0:0');
  expect(networkOf('2001:db8:1:3::1')).not.toBe(networkOf('2001:db8:1:2::1'));
});

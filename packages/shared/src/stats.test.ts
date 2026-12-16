import { describe, expect, it } from 'vitest';
import { PlayStats, median, parseJoinReport } from './stats.ts';

describe('play statistics', () => {
  it('join success and median join time come from the phones\' reports', () => {
    const s = new PlayStats(new Date('2026-12-16T10:00:00Z'));
    s.joinReport({ ok: true, ms: 12_000, tries: 1 });
    s.joinReport({ ok: true, ms: 30_000, tries: 2, error: 'ROOM_NOT_FOUND' });
    s.joinReport({ ok: true, ms: 8_000, tries: 1 });
    s.joinReport({ ok: false, tries: 3, error: 'ROOM_NOT_FOUND' });
    const j = s.snapshot().joins;
    expect(j).toMatchObject({ joined: 3, gaveUp: 1, successPercent: 75, medianSeconds: 12, retried: 2 });
    expect(j.problems).toEqual({ ROOM_NOT_FOUND: 2 });
  });

  it('reconnect rate, rooms and games', () => {
    const s = new PlayStats();
    s.dropped();
    s.dropped();
    s.reconnected();
    s.lostAfterDrop();
    s.roomOpened();
    s.roomOpened();
    s.roomClosed({ minutes: 40, maxPlayers: 4, games: ['quick-quiz'] });
    s.roomClosed({ minutes: 2, maxPlayers: 0, games: [] }); // a TV nobody joined
    s.gameStarted('quick-quiz');
    s.gameFinished('quick-quiz');
    s.gameStarted('jakaroo');
    s.gameStopped('jakaroo');
    const snap = s.snapshot();
    expect(snap.reconnect).toEqual({ drops: 2, back: 1, lost: 1, percent: 50 });
    expect(snap.rooms).toEqual({ opened: 2, closed: 2, withPlayers: 1, medianPlayers: 4, medianMinutes: 40 });
    expect(snap.games['quick-quiz']).toEqual({ started: 1, finished: 1, stopped: 0, crashed: 0 });
    expect(snap.games.jakaroo!.stopped).toBe(1);
  });

  it('nothing measured yet shows no percentages', () => {
    const snap = new PlayStats().snapshot();
    expect(snap.joins.successPercent).toBeNull();
    expect(snap.reconnect.percent).toBeNull();
    expect(median([])).toBeNull();
    expect(median([1, 3, 2, 10])).toBe(2.5);
  });

  it('reports from the internet are checked', () => {
    expect(parseJoinReport({ ok: true, ms: 5000, tries: 1 })).toEqual({ ok: true, ms: 5000, tries: 1 });
    expect(parseJoinReport({ ok: 'yes' })).toBeNull();
    expect(parseJoinReport(null)).toBeNull();
    expect(parseJoinReport({ ok: true, tries: 9999 })).toBeNull();
    // odd extras are dropped, never stored
    expect(parseJoinReport({ ok: false, tries: 1, error: '<script>', name: 'Ali' })).toEqual({ ok: false, tries: 1 });
    expect(parseJoinReport({ ok: true, ms: -5, tries: 1 })).toEqual({ ok: true, tries: 1 });
  });
});

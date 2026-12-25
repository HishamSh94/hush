// "Ali left the game page": a small notice on the TV and the phones, in every game (owner, 2026-12-26: a friend left
// to look up answers and nobody noticed).
import { useEffect, useRef, useState } from 'react';
import type { PlayerInfo } from '@hush/shared';
import { texts, useTexts } from './language.ts';

/** Away this long before we tell: pulling down the notifications for a moment is nothing. */
export const AWAY_AFTER_MS = 2000;
const SHOW_MS = 5000;

const TEXT = texts(
  { away: ' left the game page', gone: ' left the party' },
  { away: ' خرج من صفحة اللعبة', gone: ' غادر الحفلة' },
);

export interface Notice {
  key: number;
  name: string;
  text: string;
}

type Seen = Pick<PlayerInfo, 'id' | 'name' | 'away' | 'connected'>;

/** Who is gone since the last look. Not everyone at once: then it was our own connection. */
export function goneSince(before: readonly Seen[], now: readonly Seen[]): Seen[] {
  const ids = new Set(now.map((p) => p.id));
  return now.length === 0 ? [] : before.filter((p) => !ids.has(p.id));
}

/** The notices to show now. `playing`: only then is leaving the page worth telling. `myId`: never about yourself. */
export function useLeavers(players: readonly PlayerInfo[], playing: boolean, myId = ''): Notice[] {
  const t = useTexts(TEXT);
  const [notices, setNotices] = useState<Notice[]>([]);
  const before = useRef<readonly Seen[]>(players);
  const count = useRef(0);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const words = useRef(t);
  words.current = t;

  const tell = useRef((name: string, kind: 'away' | 'gone') => {
    const key = ++count.current;
    setNotices((all) => [...all.slice(-2), { key, name, text: words.current[kind] }]);
    setTimeout(() => setNotices((all) => all.filter((n) => n.key !== key)), SHOW_MS);
  }).current;

  useEffect(() => {
    const stop = (id: string) => {
      clearTimeout(timers.current.get(id));
      timers.current.delete(id);
    };
    for (const p of goneSince(before.current, players)) {
      stop(p.id);
      if (p.id !== myId) tell(p.name, 'gone');
    }
    for (const p of players) {
      const was = before.current.find((q) => q.id === p.id);
      if (!p.away || !playing) stop(p.id);
      else if (was && !was.away && p.id !== myId && !timers.current.has(p.id)) {
        timers.current.set(p.id, setTimeout(() => tell(p.name, 'away'), AWAY_AFTER_MS));
      }
    }
    before.current = players;
  }, [players, playing, myId, tell]);

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((timer) => clearTimeout(timer));
  }, []);
  return notices;
}

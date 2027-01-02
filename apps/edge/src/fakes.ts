// Test helpers for the Cloudflare room server: a fake clock and fake phones (no network).
import type { GameRules } from '@hush/sdk/game';
import type { StatsEvent } from '@hush/shared';
import { PIECE, type GameHead, type GameLog, type SavedGame } from './gameRun.ts';
import { PartyCore, type JoinRequest, type Peer, type SavedRoom } from './room.ts';
import type { EdgeServerMessage } from './protocol.ts';

export function fakeClock() {
  let now = 1_000_000;
  let timers: { at: number; fn: () => void; live: boolean }[] = [];
  return {
    now: () => now,
    random: () => 0.5,
    setTimer(ms: number, fn: () => void) {
      const timer = { at: now + ms, fn, live: true };
      timers.push(timer);
      return () => {
        timer.live = false;
      };
    },
    async advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const next = timers.filter((t) => t.live && t.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        now = next.at;
        next.live = false;
        next.fn();
        await flush();
      }
      timers = timers.filter((t) => t.live);
      now = end;
      await flush();
    },
  };
}

export const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve));

export class FakePhone implements Peer {
  messages: EdgeServerMessage[] = [];
  closedWith: number | null = null;
  id: string | null = null;
  send(message: EdgeServerMessage) {
    this.messages.push(message);
  }
  close(code: number) {
    this.closedWith ??= code;
  }
  /** The room as this phone sees it: the last full state with every patch after it applied. */
  state() {
    let room = {} as Extract<EdgeServerMessage, { t: 'state' }>['s'];
    for (const m of this.messages) {
      if (m.t === 'state') room = m.s;
      if (m.t === 'patch') room = { ...room, ...m.p };
    }
    return room;
  }
  privateView() {
    const views = this.messages.filter((m) => m.t === 'private');
    return (views[views.length - 1] as Extract<EdgeServerMessage, { t: 'private' }> | undefined)?.v;
  }
  ticket() {
    return (this.messages.find((m) => m.t === 'welcome') as Extract<EdgeServerMessage, { t: 'welcome' }>).ticket;
  }
  error() {
    return (this.messages.find((m) => m.t === 'error') as Extract<EdgeServerMessage, { t: 'error' }> | undefined)?.reason;
  }
}

/** `saved`: the room starts again from what an earlier one saved (a server restart); no TV connects by itself. */
export function setup(games: ReadonlyMap<string, GameRules>, saved?: SavedRoom, savedGame?: SavedGame, version: (gameId: string) => string = () => 'v1') {
  const clock = fakeClock();
  const saves: SavedRoom[] = [];
  /** The running game's notes, as the storage would have them. */
  const kept: { game?: { head: GameHead; pieces: GameLog[] } } = {};
  if (savedGame) {
    kept.game = { head: savedGame.head, pieces: [] };
    for (let i = 0; i < savedGame.log.length; i += PIECE) kept.game.pieces.push(savedGame.log.slice(i, i + PIECE));
  }
  const savedGameNow = (): SavedGame | undefined => (kept.game ? { head: kept.game.head, log: kept.game.pieces.flat() } : undefined);
  let closed = false;
  /** Play statistics the room reported. */
  const events: StatsEvent[] = [];
  /** Players reported in this room. */
  const playerReports: unknown[] = [];
  const room = new PartyCore('ABCD', clock, games, () => (closed = true), (event) => events.push(event), {
    saved,
    savedGame,
    version,
    onSave: (s) => saves.push(s),
    onPlayerReport: (about) => playerReports.push(about),
    onGame: (what) => {
      if (!what) kept.game = undefined;
      else if ('head' in what) kept.game = { head: what.head, pieces: [] };
      else if (kept.game) kept.game.pieces[what.n] = JSON.parse(JSON.stringify(what.notes)) as GameLog;
    },
  });
  const awake = new Set<FakePhone>();
  const connect = (request: JoinRequest) => {
    const phone = new FakePhone();
    phone.id = room.connect(phone, request);
    if (phone.id) awake.add(phone);
    return phone;
  };
  const say = (phone: FakePhone, message: object) => room.message(phone.id!, JSON.stringify(message));
  /** Time passes; awake phones and the TV keep saying "ping" (as the real pages do every 10 s). */
  const wait = async (ms: number) => {
    for (let left = ms; left > 0; left -= 5000) {
      for (const phone of awake) if (phone.closedWith === null) room.message(phone.id!, JSON.stringify({ type: 'ping', sentAt: 0 }));
      await clock.advance(Math.min(5000, left));
    }
  };
  /** The phone's link breaks (its socket closes). */
  const drop = (phone: FakePhone) => {
    awake.delete(phone);
    room.dropped(phone.id!, phone);
  };
  const tv = saved ? new FakePhone() : connect({ role: 'host', language: 'en' });
  return { savedGameNow, saves, clock, room, connect, say, wait, drop, tv, events, playerReports, isClosed: () => closed };
}

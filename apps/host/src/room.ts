// Opens the TV's room, and gets the same room back after a page refresh.
import { hostParty, rejoinParty, type PartyConnection } from '@hush/sdk';
import { deviceLanguage } from '@hush/sdk/language';

/** Opened from the dashboard (/tv/?free=try): a room with the limits of a party without Hush Pro. It keeps its own ticket. */
const TRY_FREE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('free') === 'try';
const TICKET_KEY = TRY_FREE ? 'hush.hostTicket.free' : 'hush.hostTicket';

export function saveHostTicket(ticket: string) {
  try {
    if (ticket) localStorage.setItem(TICKET_KEY, ticket);
  } catch {
    /* storage blocked: a refresh will open a new room instead */
  }
}

function loadHostTicket(): string | null {
  try {
    return localStorage.getItem(TICKET_KEY);
  } catch {
    return null;
  }
}

function clearHostTicket() {
  try {
    localStorage.removeItem(TICKET_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Takes back the room this TV had (if the server still holds it), otherwise opens a new one.
 * `fresh` skips the ticket and always opens a new room ("New room" button).
 */
async function openRoom(fresh: boolean): Promise<PartyConnection> {
  const ticket = fresh ? null : loadHostTicket();
  if (ticket) {
    const back = await rejoinParty(ticket);
    if (back) return back;
  }
  clearHostTicket();
  const connection = await hostParty(undefined, deviceLanguage(), TRY_FREE);
  saveHostTicket(connection.ticket());
  return connection;
}

// Kept outside React so that React's double-run in development can't open two rooms.
let currentKey = -1;
let current: Promise<PartyConnection> | null = null;

/** The room for request number `key`. Same key -> same room. A new key opens or takes back a room. */
export function roomFor(key: number, fresh: boolean): Promise<PartyConnection> {
  if (key !== currentKey || !current) {
    const previous = current;
    currentKey = key;
    current = (async () => {
      // Make sure an old room is properly closed before opening a fresh one.
      if (fresh && previous) await previous.then((c) => c.leave()).catch(() => {});
      return openRoom(fresh);
    })();
    current.catch(() => {
      current = null; // let the next try start over
    });
  }
  return current;
}

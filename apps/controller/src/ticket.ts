// The phone's "re-entry ticket": lets it take back its seat after a page reload.
// Stored in localStorage so it survives Safari reloading a sleeping tab.

const KEY = 'hush.ticket';

export function loadTicket(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveTicket(ticket: string) {
  try {
    if (ticket) localStorage.setItem(KEY, ticket);
  } catch {
    /* private browsing: reconnect after a reload won't work, live reconnect still does */
  }
}

export function clearTicket() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

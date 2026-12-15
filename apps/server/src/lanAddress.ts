import { networkInterfaces } from 'node:os';

/** Private home-network ranges: 192.168.x.x, 10.x.x.x, 172.16-31.x.x */
function isPrivate(ip: string): boolean {
  return /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}

/**
 * Finds this PC's address on the home network, so phones can reach it.
 * Prefers 192.168.x.x (typical home routers). Skips virtual adapters (WSL, VPN, Docker) where possible.
 */
export function findLanAddress(): string | null {
  const candidates: { ip: string; name: string }[] = [];
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    for (const a of addresses ?? []) {
      if (a.family === 'IPv4' && !a.internal && isPrivate(a.address)) candidates.push({ ip: a.address, name });
    }
  }
  const isVirtual = (name: string) => /vethernet|wsl|docker|virtual|vmware|vbox|hyper-v|tailscale|zerotier/i.test(name);
  const score = (c: { ip: string; name: string }) =>
    (isVirtual(c.name) ? 0 : 10) + (c.ip.startsWith('192.168.') ? 2 : 0) + (/wi-?fi|wlan|ethernet/i.test(c.name) ? 1 : 0);
  candidates.sort((a, b) => score(b) - score(a));
  return candidates[0]?.ip ?? null;
}

// Player avatars: original drawn characters (no emoji). The drawings live in @hush/theme/avatar.
// Free ones now; the paid EPIC ones (1 USD each, not in the Hush Pro plan) come in Phase 2.

export const AVATARS = [
  { id: 'curly', name: 'Curly' },
  { id: 'cap', name: 'Cap & beard' },
  { id: 'glasses', name: 'Glasses' },
  { id: 'long-hair', name: 'Long hair' },
  { id: 'hijab', name: 'Hijab' },
  { id: 'buns', name: 'Space buns' },
  { id: 'shemagh', name: 'Shemagh & sunglasses' },
  { id: 'cat', name: 'Cat' },
  { id: 'robot', name: 'Robot' },
] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];

export const AVATAR_IDS: readonly AvatarId[] = AVATARS.map((a) => a.id);

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && (AVATAR_IDS as readonly string[]).includes(value);
}

/** An avatar for a player who has not picked one: the first one nobody in the room has yet. */
export function freeAvatar(taken: readonly string[]): AvatarId {
  return AVATAR_IDS.find((id) => !taken.includes(id)) ?? AVATAR_IDS[taken.length % AVATAR_IDS.length]!;
}

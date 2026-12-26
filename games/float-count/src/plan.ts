// Don't Blink: what happens in one round, written down before it starts (who jumps when, tricks and surprises).
import {
  BURST,
  KINDS,
  MIN_STRANGERS,
  OWN,
  OWN_HALF,
  ROUND_OBJECTS,
  SURPRISES,
  SURPRISES_IN,
  SURPRISE_GROUPS,
  TOGETHER,
  type Kind,
  type Look,
  type Mode,
  type Surprise,
} from './types.ts';

export type Owners = Record<string, Kind>;

export type Step =
  | { type: 'group'; looks: Look[]; progress: number; surprise: Surprise | null }
  | { type: 'surprise'; surprise: Surprise }
  | { type: 'switch'; owners: Owners };

type Random = () => number;
const between = (random: Random, min: number, max: number) => min + Math.floor(random() * (max - min + 1));

export function shuffle<T>(random: Random, items: readonly T[]): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** A different object for everyone: each player takes another player's; someone alone gets one nobody had. */
export function switched(random: Random, owners: Owners): Owners {
  const ids = shuffle(random, Object.keys(owners));
  if (ids.length === 1) {
    const free = KINDS.filter((kind) => kind !== owners[ids[0]!]);
    return { [ids[0]!]: free[Math.floor(random() * free.length)]! };
  }
  return Object.fromEntries(ids.map((id, i) => [id, owners[ids[(i + 1) % ids.length]!]!]));
}

type Item = Pick<Look, 'kind' | 'mark'>;

/** The objects of a round (or half of one), mixed. Every player's kind gets the same number of tricks. */
function items(random: Random, owners: Owners, mode: Mode, own: { min: number; max: number }, fill: number): Item[] {
  const list: Item[] = [];
  const owned = Object.values(owners);
  const add = (kind: Kind, times: number, marked: boolean) => {
    for (let i = 0; i < times; i++) list.push(marked && i === 0 ? { kind, mark: 'gold' } : { kind });
    if (marked) list.push({ kind, mark: 'fake' });
  };
  for (const kind of owned) add(kind, between(random, own.min, own.max), mode > 1);
  const free = shuffle(random, KINDS.filter((kind) => !owned.includes(kind)));
  if (free.length > 0) {
    const strangers = Math.max(MIN_STRANGERS, fill - list.length);
    for (let i = 0; i < strangers; i++) {
      const mark = mode > 1 && random() < 0.2 ? (random() < 0.5 ? 'fake' : 'gold') : undefined;
      list.push({ kind: free[i % free.length]!, ...(mark ? { mark } : {}) });
    }
  }
  return shuffle(random, list);
}

/** How this object jumps. Behind clouds it must come out on top, and only once. */
function look(random: Random, item: Item, mode: Mode, surprise: Surprise | null): Look {
  if (surprise === 'clouds') return { ...item, up: between(random, 85, 92) };
  const result: Look = { ...item, up: between(random, 50, 90) };
  if (surprise === 'upside') result.drop = true;
  if (surprise === 'tiny') result.tiny = true;
  if (surprise) return result;
  const luck = random();
  if (luck < 0.12) return { ...result, up: between(random, 75, 90), move: 'twice' };
  // Not with a mark on it: a turning mark is hard to read.
  if (luck < 0.26 && !item.mark) return { ...result, move: 'spin' };
  if (luck < 0.38 && mode > 1) return { ...result, up: between(random, 28, 34) }; // just a peek
  return result;
}

/** Puts the objects in groups, with the surprises spread over them. */
function groups(random: Random, queue: Item[], mode: Mode, surprises: Surprise[], from: number, to: number): Step[] {
  const steps: Step[] = [];
  let done = 0;
  const take = (size: number, surprise: Surprise | null) => {
    const part = queue.slice(done, done + size);
    if (part.length === 0) return;
    const progress = from + (to - from) * (done / Math.max(1, queue.length - 1));
    steps.push({ type: 'group', looks: part.map((item) => look(random, item, mode, surprise)), progress, surprise });
    done += part.length;
  };
  const size = () => {
    const progress = from + (to - from) * (done / queue.length);
    return between(random, ...TOGETHER[mode][Math.min(2, Math.floor(progress * 3))]!);
  };
  for (let next = 0; done < queue.length; ) {
    if (next < surprises.length && done / queue.length >= (next + 0.3) / surprises.length) {
      const surprise = surprises[next++]!;
      steps.push({ type: 'surprise', surprise });
      if (surprise === 'burst') for (let i = 0; i < 2; i++) take(BURST, surprise);
      else for (let i = 0; i < SURPRISE_GROUPS; i++) take(size(), surprise);
    } else take(size(), null);
  }
  return steps;
}

/** `seen`: the surprises of earlier rounds. They only come back once all the others had their turn. */
export function planRound(random: Random, owners: Owners, mode: Mode, seen: readonly Surprise[] = []): Step[] {
  const fresh = shuffle(random, SURPRISES).sort((a, b) => Number(seen.includes(a)) - Number(seen.includes(b)));
  const surprises = shuffle(random, fresh.slice(0, SURPRISES_IN[mode]));
  if (mode < 3) return groups(random, items(random, owners, mode, OWN, ROUND_OBJECTS), mode, surprises, 0, 1);
  const second = switched(random, owners);
  const half = surprises.length / 2;
  return [
    ...groups(random, items(random, owners, mode, OWN_HALF, ROUND_OBJECTS / 2), mode, surprises.slice(0, half), 0, 0.5),
    { type: 'switch', owners: second },
    ...groups(random, items(random, second, mode, OWN_HALF, ROUND_OBJECTS / 2), mode, surprises.slice(half), 0.5, 1),
  ];
}

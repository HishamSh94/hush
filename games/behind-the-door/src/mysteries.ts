// The mystery files (content/<language>/behind-the-door/mysteries.json), loaded on the server only.
import en from '../../../content/en/behind-the-door/mysteries.json' with { type: 'json' };
import ar from '../../../content/ar/behind-the-door/mysteries.json' with { type: 'json' };

export interface Mystery {
  id: string;
  /** Who or what is behind the door. */
  answer: string;
  /** Exactly 5, from very hard to very easy. */
  clues: string[];
  /** 3 extra clues for single phones, about as hard as clue 2 or 3. */
  secrets: string[];
  /** 4 clues only the Hard level uses. */
  hard: string[];
  /** 3 wrong answers close to the real one (same kind, same country, same time…), so the answer list gives nothing away. */
  decoys: string[];
}

/** The TV clues and the secret clues for a level. Hard: one hard, one medium and one easy clue (owner,
 * 2027-01-01: everyone can still guess), and harder secret clues. */
export function cluesFor(m: Mystery, hard: boolean): { tv: string[]; secrets: string[] } {
  return hard ? { tv: [m.hard[0]!, m.clues[2]!, m.clues[4]!], secrets: [m.hard[3]!, m.clues[0]!, m.clues[1]!] } : { tv: m.clues, secrets: m.secrets };
}

export interface Category {
  id: string;
  name: string;
  mysteries: Mystery[];
}

export interface MysteryFile {
  title: string;
  categories: Category[];
}

export type Language = 'en' | 'ar';

export const MYSTERY_FILES: Record<Language, MysteryFile> = { en, ar };

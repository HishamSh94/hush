// Both word books, opened the first time a room plays the game (server only).
import en from './data/en.json' with { type: 'json' };
import ar from './data/ar.json' with { type: 'json' };
import { WordBook, type Language } from './words.ts';

const FILES = { en, ar };
const open = new Map<Language, WordBook>();

export function wordBook(language: Language): WordBook {
  let book = open.get(language);
  if (!book) open.set(language, (book = new WordBook(FILES[language], language)));
  return book;
}

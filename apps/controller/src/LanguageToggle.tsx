// Leader only: the room's language. Every game is played in it (questions, words, prompts), so it
// is not asked again for each game.
import type { PartyConnection } from '@hush/sdk';
import type { RoomLanguage } from '@hush/shared';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts({ label: 'Language' }, { label: 'اللغة' });

const NAMES: Record<RoomLanguage, { label: string; lang: string }> = {
  en: { label: 'English', lang: 'en' },
  ar: { label: 'العربية', lang: 'ar' },
};

export function LanguageToggle({ connection, language }: { connection: PartyConnection; language: RoomLanguage }) {
  const t = useTexts(TEXT);
  return (
    <div className="language-toggle" role="radiogroup" aria-label={t.label}>
      {(Object.keys(NAMES) as RoomLanguage[]).map((id) => (
        <button
          key={id}
          role="radio"
          aria-checked={language === id}
          lang={NAMES[id].lang}
          className={language === id ? 'on' : ''}
          onClick={() => language !== id && connection.send({ type: 'language', language: id })}
        >
          {NAMES[id].label}
        </button>
      ))}
    </div>
  );
}

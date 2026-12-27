// Links at the bottom of the home, join, about and legal pages, and the English / Arabic switch
// (the phone's own language; inside a room the leader picks the room's language instead).
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { setDeviceLanguage } from './deviceLanguage.tsx';
import { CONTACT_EMAIL } from './site.ts';

const TEXT = texts(
  { nav: 'About Hush Party', about: 'What is Hush Party?', games: 'The games', privacy: 'Privacy', terms: 'Terms', remove: 'Delete my account' },
  { nav: 'عن هش بارتي', about: 'ما هي هش بارتي؟', games: 'الألعاب', privacy: 'الخصوصية', terms: 'الشروط', remove: 'احذف حسابي' },
);

export function SiteFooter({ about = false }: { about?: boolean }) {
  const t = useTexts(TEXT);
  const language = useLanguage();
  return (
    <footer className="site-footer">
      <nav aria-label={t.nav}>
        {about && <a href="/about">{t.about}</a>}
        <a href="/games">{t.games}</a>
        <a href="/privacy">{t.privacy}</a>
        <a href="/terms">{t.terms}</a>
        <a href="/delete-account">{t.remove}</a>
        <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">
          {CONTACT_EMAIL}
        </a>
        {language === 'ar' ? (
          <button type="button" className="link-button" lang="en" onClick={() => setDeviceLanguage('en')}>
            English
          </button>
        ) : (
          <button type="button" className="link-button" lang="ar" onClick={() => setDeviceLanguage('ar')}>
            العربية
          </button>
        )}
      </nav>
    </footer>
  );
}

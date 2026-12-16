// Links at the bottom of the home, join, about and legal pages.
import { CONTACT_EMAIL } from './site.ts';

export function SiteFooter({ about = false }: { about?: boolean }) {
  return (
    <footer className="site-footer">
      <nav aria-label="About Hush Party">
        {about && <a href="/about">What is Hush Party?</a>}
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </nav>
    </footer>
  );
}

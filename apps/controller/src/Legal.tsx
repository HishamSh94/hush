// The privacy policy (/privacy) and the terms of use (/terms).
// Plain-language, written for how Hush Party works today: no accounts, no payments, no ads, no tracking.
// Update both (and LAST_UPDATED) BEFORE adding login, the Hero plan, analytics or anything else that collects data.
// The Arabic pages (LegalAr.tsx) are a DRAFT translation: the English text is the one that counts until a lawyer
// has checked the Arabic. Change both languages together.
import { useEffect, type ReactNode } from 'react';
import { APP_NAME, SITE } from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import { SiteFooter } from './SiteFooter.tsx';
import { useLanguage } from '@hush/sdk/language';
import { PrivacyPolicyAr, TermsOfUseAr } from './LegalAr.tsx';

import { CONTACT_EMAIL } from './site.ts';
export const LAST_UPDATED = '17 December 2026';
export const LAST_UPDATED_AR = '17 ديسمبر 2026';
export const MIN_AGE = 7;

export const mail = <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a>;

/** One legal page. `draft`: a note above the text (the Arabic translation is not checked by a lawyer yet). */
export function Page({ title, date, draft, children }: { title: string; date: string; draft?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);
  return (
    <div className="legal">
      <a className="brand-lockup legal-logo" href="/about" aria-label={APP_NAME}>
        <LogoFace />
        <span className="logo brand" dir="ltr">
          {APP_NAME.toLowerCase()}!
        </span>
      </a>
      <article className="legal-body sticker">
        {draft && <p className="legal-draft">{draft}</p>}
        <h1>{title}</h1>
        <p className="legal-date">{date}</p>
        {children}
      </article>
      <SiteFooter about />
    </div>
  );
}

/** /privacy in the page's language (Arabic: the draft translation). */
export function PrivacyPolicy() {
  return useLanguage() === 'ar' ? <PrivacyPolicyAr /> : <PrivacyPolicyEn />;
}

/** /terms in the page's language (Arabic: the draft translation). */
export function TermsOfUse() {
  return useLanguage() === 'ar' ? <TermsOfUseAr /> : <TermsOfUseEn />;
}

function PrivacyPolicyEn() {
  return (
    <Page title="Privacy policy" date={`Last updated: ${LAST_UPDATED}`}>
      <p>
        {APP_NAME} ({SITE.url.replace('https://', '')}) is a party game you play on a TV with your phones. It is run by
        the {APP_NAME} team ("we"). This page explains what information the game uses, why, and for how long.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>You don't need an account to play.</li>
        <li>No ads, no tracking, and no cookies for any of those.</li>
        <li>We count how games go (for example how long joining takes) as plain numbers that never include who you are.</li>
        <li>If the game breaks, it sends us an error report so we can fix it. It never includes your name or answers.</li>
        <li>We never sell or share your information for advertising.</li>
        <li>Your name and answers exist only while your game room is open. Then they are gone.</li>
      </ul>

      <h2>What we use, and why</h2>
      <h3>The name you type</h3>
      <p>
        When you join a room you type a name. Everyone in that room sees it on the TV and on their phones. Please use a
        first name or a nickname, never your full name. The name is kept in the game server's memory only while the
        room is open. It is not saved in a database, and it is deleted when the room closes.
      </p>
      <h3>What you type and tap during games</h3>
      <p>
        Answers, fake answers, clues, votes and taps are sent to the game server so the game can run and show them to
        the room. Like names, they are kept only in memory while the room is open, and are deleted when it closes. A
        word filter checks names and typed answers for offensive words.
      </p>
      <h3>What stays on your device</h3>
      <p>
        Your phone remembers the last name you used and a "seat ticket", so it can rejoin the same seat if it falls
        asleep or loses Wi-Fi. The TV remembers its room the same way. These are kept in your browser's storage (not
        cookies) and never leave your device except to rejoin. You can remove them by clearing this site's data in your
        browser.
      </p>
      <h3>Technical information</h3>
      <p>
        Like every website, our hosting providers see technical details such as your IP address, browser type and the
        time of each request. They use them to deliver the pages, keep the service running and protect it from abuse,
        and may keep short-lived logs under their own policies. We don't use this information to identify you.
      </p>

      <h3>Error reports</h3>
      <p>
        When something goes wrong (the page crashes, or a phone can't get its seat back), the game sends an
        error report so we can fix it. A report contains the error and where in the game's code it happened,
        the page (with the room code removed), whether it came from a phone, the TV or the server, and your
        browser type (for example "Chrome on Android"). It never contains your name, your answers or anything
        you typed, and we ask our provider not to store IP addresses. Reports are kept for up to 90 days.
      </p>

      <h3>Play statistics</h3>
      <p>
        To check the game works well, our server counts things like rooms opened, games played, how many players
        were in a room, and whether phones got back in after losing the connection. After you join a room, your
        phone also tells our server how long joining took and how many tries it needed (or, if you gave up, the
        last problem it showed). These are counts only: no name, no answers, no room code, no IP address, nothing
        that identifies you or your phone. They stay on our game server and are not shared with anyone.
      </p>

      <h2>Who helps us run the game</h2>
      <ul>
        <li>
          <strong>Cloudflare</strong> delivers the website.
        </li>
        <li>
          <strong>Render</strong> runs the game server, in Frankfurt, Germany.
        </li>
        <li>
          <strong>Sentry</strong> receives the error reports described above.
        </li>
      </ul>
      <p>
        These providers may process data in countries other than yours. The site loads no fonts, scripts or images
        from anyone else; error reports are sent straight from the page to Sentry.
      </p>

      <h2>Children</h2>
      <p>
        {APP_NAME} is for players aged {MIN_AGE} and over. Children under 13 should play only with permission from a
        parent or guardian, ideally with an adult in the room. Children should use a nickname, never their full name or
        other personal details. We don't knowingly collect any personal information from children apart from the
        nickname, which is deleted when the room closes. If you think a child has shared personal information with us,
        write to {mail} and we will help.
      </p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live, you may have the right to ask what information we hold about you, and to have it
        corrected or deleted. Because we don't keep names or answers after a room closes, we usually hold nothing about
        you. To ask a question or make a request, write to {mail}. We answer within 30 days.
      </p>

      <h2>Changes</h2>
      <p>
        We plan to add optional sign-in (with Google or Apple) and a paid plan. Before they launch we will update this
        policy to explain what they collect, and change the date at the top. If a change matters, we will also say so
        in the game.
      </p>

      <h2>Contact</h2>
      <p>Questions about privacy: {mail}</p>
    </Page>
  );
}

function TermsOfUseEn() {
  return (
    <Page title="Terms of use" date={`Last updated: ${LAST_UPDATED}`}>
      <p>
        These terms apply when you use {APP_NAME} ({SITE.url.replace('https://', '')}), run by the {APP_NAME} team
        ("we"). By playing, you agree to them. If you don't agree, please don't use {APP_NAME}.
      </p>

      <h2>1. The game</h2>
      <p>
        {APP_NAME} lets you play party games on a shared screen, using phones as controllers. It is free to play right
        now. We are still building it, so games and features will change, and the service may sometimes be
        unavailable. We provide it as it is, without promises that it will always work perfectly.
      </p>

      <h2>2. Who can play</h2>
      <p>
        Players must be {MIN_AGE} or older. Children under 13 may play only with permission from a parent or guardian,
        who is responsible for how they use {APP_NAME}. The person hosting a party on their screen is responsible for
        the people they invite and for what is shown on that screen.
      </p>

      <h2>3. Play nice</h2>
      <p>When you play, please don't:</p>
      <ul>
        <li>use names or type answers that are offensive, hateful, sexual, threatening or bullying;</li>
        <li>share anyone's personal details, including your own full name, address or phone number;</li>
        <li>pretend to be someone else in a way that misleads or hurts them;</li>
        <li>cheat with bots or scripts, or try to break, overload or get around the game or its servers.</li>
      </ul>
      <p>
        A word filter catches some offensive words in names and answers, but it can't catch everything. We may remove
        content, close rooms or block access for anyone who breaks these rules.
      </p>

      <h2>4. Your content and ours</h2>
      <p>
        What you type stays yours. You allow us to show it to the other players in your room while the game runs;
        after that it is deleted (see the <a href="/privacy">privacy policy</a>). The games, questions, words, designs
        and the {APP_NAME} name belong to us. Please don't copy them or present them as your own.
      </p>

      <h2>5. Paid features</h2>
      <p>
        Nothing is for sale yet. When we add paid features (such as the Hero plan or extra avatars), we will add their
        terms, including prices, renewals and refunds, here before anyone can buy them.
      </p>

      <h2>6. Responsibility</h2>
      <p>
        As far as the law allows, we are not responsible for losses caused by using or not being able to use{' '}
        {APP_NAME}, or by what other players type or do. Nothing in these terms takes away rights you have by law as a
        consumer.
      </p>

      <h2>7. Changes</h2>
      <p>
        We may update these terms as {APP_NAME} grows. We will change the date at the top, and say so in the game if a
        change matters. If you keep playing after a change, the new terms apply.
      </p>

      <h2>8. Contact</h2>
      <p>Questions about these terms: {mail}</p>
    </Page>
  );
}

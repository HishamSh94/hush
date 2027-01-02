// The privacy policy (/privacy) and the terms of use (/terms).
// Plain-language, written for how Hush Party works today: no payments, no ads,
// only Cloudflare's cookie-free visitor statistics (owner keeps them on, 2026-12-20).
// Two versions in one: `withAccounts` (accounts, 13+) is what everybody gets once ACCOUNTS is 'on'. Until then only
// phones opened with ?accounts=on see it, which is also how the owner and the lawyer read it: /privacy?accounts=on.
// Update both pages (and LAST_UPDATED) BEFORE adding the Hush Pro plan, analytics or anything else that collects data.
// A lawyer checked the version with accounts in both languages (owner, 2026-12-20), also what was added
// that day: "Visitor statistics" and codes for two-step sign-in. Change both languages together.
// Not checked by the lawyer yet: "If you report a question" (2026-12-26); the date of birth is now asked with Google
// too, and the link to /delete-account (2026-12-27); "Hush Pro" in the list of what an account keeps, and
// "If someone reports a player" (2027-01-02).
import { useEffect, useState, type ReactNode } from 'react';
import { ACCOUNT_AGE, APP_NAME, PASSWORD_MIN, SITE } from '@hush/shared';
import { LogoFace } from '@hush/theme/logo';
import { SiteFooter } from './SiteFooter.tsx';
import { useLanguage } from '@hush/sdk/language';
import { PrivacyPolicyAr, TermsOfUseAr } from './LegalAr.tsx';
import { accountsWanted } from './account.ts';
import { CONTACT_EMAIL } from './site.ts';
export const PRIVACY_UPDATED = '2 January 2027';
export const PRIVACY_UPDATED_AR = '2 يناير 2027';
/** The terms of use. */
export const LAST_UPDATED = '20 December 2026';
export const LAST_UPDATED_AR = '20 ديسمبر 2026';
/** While people can play without an account. With accounts: ACCOUNT_AGE. */
export const MIN_AGE = 7;

export const mail = <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a>;

/** One legal page. `draft`: a note above the text (the Arabic version without accounts was never checked by a lawyer). */
export function Page({ title, date, draft, children }: { title: string; date?: string; draft?: ReactNode; children: ReactNode }) {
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
        {date && <p className="legal-date">{date}</p>}
        {children}
      </article>
      <SiteFooter about />
    </div>
  );
}

/** /privacy in the page's language (Arabic: the draft translation). */
export function PrivacyPolicy() {
  const [withAccounts] = useState(accountsWanted);
  return useLanguage() === 'ar' ? <PrivacyPolicyAr withAccounts={withAccounts} /> : <PrivacyPolicyEn withAccounts={withAccounts} />;
}

/** /terms in the page's language (Arabic: the draft translation). */
export function TermsOfUse() {
  const [withAccounts] = useState(accountsWanted);
  return useLanguage() === 'ar' ? <TermsOfUseAr withAccounts={withAccounts} /> : <TermsOfUseEn withAccounts={withAccounts} />;
}

export interface Version {
  withAccounts: boolean;
}

function PrivacyPolicyEn({ withAccounts }: Version) {
  return (
    <Page title="Privacy policy" date={`Last updated: ${PRIVACY_UPDATED}`}>
      <p>
        {APP_NAME} ({SITE.url.replace('https://', '')}) is a party game you play on a TV with your phones. It is run by
        the {APP_NAME} team ("we"). This page explains what information the game uses, why, and for how long.
      </p>

      <h2>The short version</h2>
      <ul>
        {withAccounts ? (
          <>
            <li>You need an account to play, and you must be {ACCOUNT_AGE} or older.</li>
            <li>We keep only what the account needs: your email, name, date of birth, character, and a scrambled password.</li>
            <li>You can delete your account yourself, at any time, in "My account".</li>
          </>
        ) : (
          <li>You don't need an account to play.</li>
        )}
        <li>No ads, and no cookies for ads or statistics. We don't follow you to other websites.</li>
        <li>We count visits to our pages, without knowing who you are.</li>
        <li>We count how games go (for example how long joining takes) as plain numbers that never include who you are.</li>
        <li>If the game breaks, it sends us an error report so we can fix it. It never includes your name or answers.</li>
        <li>We never sell or share your information for advertising.</li>
        <li>
          {withAccounts
            ? 'Your answers exist only while your game room is open. Then they are gone.'
            : 'Your name and answers exist only while your game room is open. Then they are gone.'}
        </li>
      </ul>

      <h2>What we use, and why</h2>
      {withAccounts && (
        <>
          <h3>Your account</h3>
          <p>You can create an account with your email address or with Google. We keep:</p>
          <ul>
            <li>
              <strong>Your email address</strong>, to sign you in, to send you a code when you create an account,
              choose a new password or use two-step sign-in, and to answer you if you write to us. Other players never see it, and we don't send
              advertising.
            </li>
            <li>
              <strong>Your date of birth</strong>, to check that you are{' '}
              {ACCOUNT_AGE} or older, and later to check that someone buying a paid plan is an adult. Other players never
              see it. If you are too young we refuse the sign-up and don't keep what you typed.
            </li>
            <li>
              <strong>Your password</strong> (when you sign up with your email), only in a scrambled form (a hash) that
              nobody can read, including us.
            </li>
            <li>
              <strong>Your name and character</strong>, so you don't choose them again every time. Everyone in your room
              sees them.
            </li>
            <li>
              <strong>The dates</strong> when you created the account and last signed in.
            </li>
            <li>
              <strong>Hush Pro</strong>, if we gave it to you: since when and until when. Everyone in your room sees the
              "Pro" badge next to your name. We clear these dates out 90 days after it ends.
            </li>
          </ul>
          <p>
            If you choose "Continue with Google", Google tells us your name, your email address and a number that stands
            for your Google account. We use the name as your first player name. We never see your Google password, and we
            can't see anything else in your Google account.
          </p>
          <p>
            We keep your account until you delete it: "My account" on the join page, then "Delete my account", or on the
            page <a href="/delete-account">Delete your account</a>. That
            removes all of the above from our database at once. Our database provider also keeps automatic safety copies,
            from which it disappears within 30 days. A sign-up you don't finish expires after 10 minutes and is then
            cleared out.
          </p>
          <p>
            To stop people guessing passwords or flooding us with sign-ups, we count tries per email address and per
            internet (IP) address. These counts hold a scrambled fingerprint, not the address itself, and are cleared out
            after about a day.
          </p>
        </>
      )}
      <h3>The name you type</h3>
      <p>
        When you join a room you type a name. Everyone in that room sees it on the TV and on their phones. Please use a
        first name or a nickname, never your full name. The game server keeps the names in a room only while the room is
        open, with a saved copy so the party survives a restart, and deletes them when the room closes.
        {withAccounts && ' The name in your account stays until you change it or delete the account.'}
      </p>
      <h3>What you type and tap during games</h3>
      <p>
        Answers, fake answers, clues, votes and taps are sent to the game server so the game can run and show them to
        the room. They are kept only in the server's memory while the room is open, and are gone when it closes. A
        word filter checks names and typed answers for offensive words.
      </p>
      <h3>What stays on your device</h3>
      <p>
        Your phone remembers the last name you used and a "seat ticket", so it can rejoin the same seat if it falls
        asleep or loses Wi-Fi. The TV remembers its room the same way. These are kept in your browser's storage (not
        cookies) and never leave your device except to rejoin. You can remove them by clearing this site's data in your
        browser.
      </p>
      {withAccounts && (
        <p>
          When you sign in, we also set one cookie that keeps you signed in on that phone. It lasts 180 days after your
          last visit, or until you sign out. Signing in with Google uses a second one for up to 10 minutes. Both are
          needed for signing in, and we use them for nothing else.
        </p>
      )}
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
        To check the game works well, our server counts things like rooms opened, games played, when and how long,
        with which settings and how many players, and whether phones got back in after losing the connection. After you join a room, your
        phone also tells our server how long joining took and how many tries it needed (or, if you gave up, the
        last problem it showed). These are counts only: no name, no answers, no room code, no IP address, nothing
        that identifies you or your phone. They stay on our game server and are not shared with anyone.
      </p>
      <p>
        If you report a question, our server keeps the question and the reason you chose, so we can correct it. It does
        not keep who reported it.
      </p>

      {withAccounts && (
        <>
          <h3>If someone reports a player</h3>
          <p>
            Anyone in a room can report another player. We then keep the reported player's name in that room, which account
            it was, the reason and the date, so that we can check it and act on it. We do not keep who reported, and we
            don't tell the reported player. We delete a report after 90 days, or when the reported account is deleted.
          </p>
          <p>
            If the party leader blocks a player, the room remembers that account so it can't come back. That is gone when
            the room closes.
          </p>
        </>
      )}

      <h3>Visitor statistics</h3>
      <p>
        To see how many people visit and how fast the pages load, we use Cloudflare Web Analytics. A small script from
        Cloudflare tells it which page was opened (the address can include a room code), how long it took to load, the
        website you came from, your type of browser and device, and your country. It uses no cookies, stores nothing on
        your device, and Cloudflare says it does not keep your IP address. We only see totals, never who you are.
      </p>

      <h2>Who helps us run the game</h2>
      <ul>
        <li>
          <strong>Cloudflare</strong> delivers the website, counts the visits and runs the game server
          {withAccounts && ', stores the accounts (in Europe), and sends our emails'}.
        </li>
        {withAccounts && (
          <li>
            <strong>Google</strong> confirms who you are, only if you choose "Continue with Google".
          </li>
        )}
        <li>
          <strong>Sentry</strong> receives the error reports described above.
        </li>
      </ul>
      <p>
        These providers may process data in countries other than yours. Apart from Cloudflare's statistics
        script, the site loads no fonts, scripts or images from anyone else; error reports are sent straight from the page to Sentry.
      </p>

      <h2>Children</h2>
      {withAccounts ? (
        <p>
          {APP_NAME} is for players aged {ACCOUNT_AGE} and over. Children under {ACCOUNT_AGE} may not create an account
          or play. We ask for your date of birth when you sign up, and everyone who signs up confirms that
          they are {ACCOUNT_AGE} or older. If we learn that a younger child has an account, we delete it. If you think
          that has happened, write to {mail} and we will help.
        </p>
      ) : (
      <p>
        {APP_NAME} is for players aged {MIN_AGE} and over. Children under 13 should play only with permission from a
        parent or guardian, ideally with an adult in the room. Children should use a nickname, never their full name or
        other personal details. We don't knowingly collect any personal information from children apart from the
        nickname, which is deleted when the room closes. If you think a child has shared personal information with us,
        write to {mail} and we will help.
      </p>
      )}

      <h2>Your rights</h2>
      <p>
        Depending on where you live, you may have the right to ask what information we hold about you, and to have it
        corrected or deleted.{' '}
        {withAccounts
          ? 'You can change your name and character, and delete your account, in "My account". For anything else, such as a copy of what we hold or a correction of your date of birth, write to us.'
          : "Because we don't keep names or answers after a room closes, we usually hold nothing about you."}{' '}
        To ask a question or make a request, write to {mail}. We answer within 30 days.
      </p>

      <h2>Changes</h2>
      <p>
        {withAccounts
          ? 'We plan to add sign-in with Apple and a paid plan.'
          : 'We plan to add accounts (with an email address or Google) and a paid plan.'}{' '}
        Before they launch we will update this policy to explain what they collect, and change the date at the top. If a change matters, we will also say so
        in the game.
      </p>

      <h2>Contact</h2>
      <p>Questions about privacy: {mail}</p>
    </Page>
  );
}

function TermsOfUseEn({ withAccounts }: Version) {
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

      <h2>{withAccounts ? '2. Who can play, and your account' : '2. Who can play'}</h2>
      {withAccounts && (
        <>
          <p>
            You must be {ACCOUNT_AGE} or older, and you need an account to play. If the law where you live says you are
            not an adult yet, a parent or guardian must agree to these terms for you. The person hosting a party on their
            screen is responsible for the people they invite and for what is shown on that screen.
          </p>
          <p>About your account:</p>
          <ul>
            <li>give your real date of birth and an email address that is yours;</li>
            <li>
              choose a password of at least {PASSWORD_MIN} characters that you don't use anywhere else, and keep it to
              yourself;
            </li>
            <li>the account is for you alone: don't share or sell it;</li>
            <li>write to {mail} if you think someone else is using it;</li>
            <li>
              you can delete it at any time in "My account". We may close an account that breaks these terms, or that
              belongs to someone under {ACCOUNT_AGE}.
            </li>
          </ul>
        </>
      )}
      {!withAccounts && (
      <p>
        Players must be {MIN_AGE} or older. Children under 13 may play only with permission from a parent or guardian,
        who is responsible for how they use {APP_NAME}. The person hosting a party on their screen is responsible for
        the people they invite and for what is shown on that screen.
      </p>
      )}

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
        Nothing is for sale yet. When we add paid features (such as the Hush Pro plan or extra avatars), we will add their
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

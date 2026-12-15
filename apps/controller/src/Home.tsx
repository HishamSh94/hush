// hushparty.app: the first page anyone sees. Join with this phone, or host on this screen (TV / computer).
import { APP_NAME } from '@hush/shared';
import { tvUrl } from './site.ts';

export function Home({ onJoin }: { onJoin(): void }) {
  return (
    <main className="screen home">
      <h1 className="logo brand">{APP_NAME.toLowerCase()}!</h1>
      <p className="hint">Party games on the big screen. Everyone plays on their phone.</p>
      <div className="home-choices">
        <button className="home-choice sticker tone-coral" onClick={onJoin}>
          <span className="home-choice-title">Join a party</span>
          <span className="home-choice-hint">Play on this phone</span>
        </button>
        {/* A plain link: the TV page is its own small app, so phones never download it. */}
        <a className="home-choice sticker tone-teal" href={tvUrl()}>
          <span className="home-choice-title">Host a party</span>
          <span className="home-choice-hint">On the TV or computer everyone can see</span>
        </a>
      </div>
    </main>
  );
}

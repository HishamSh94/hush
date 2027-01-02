// The public page on deleting an account (/delete-account): how it works, what goes, and a button to do it right here.
// Google Play asks for its address in the "Data safety" form, so it has to work without the app: keep the address.
//   /delete-account       the explanation
//   /delete-account/now   sign in (also the page Google sends people back to), confirm, deleted
import { useCallback, useEffect, useState } from 'react';
import { APP_NAME, type AccountInfo, type AccountStatus } from '@hush/shared';
import { texts, useTexts } from '@hush/sdk/language';
import { accountStatus, failureOf, type AccountFailure } from './account.ts';
import { forgetPlayer } from './App.tsx';
import { Page, mail } from './Legal.tsx';
import { DeleteConfirm } from './MyAccount.tsx';
import { ACCOUNT_TEXT, SignIn } from './SignIn.tsx';

const INFO = '/delete-account';
export const DELETE_NOW = `${INFO}/now`;

const TEXT = texts(
  {
    title: 'Delete your account',
    lead: `You can delete your ${APP_NAME} account yourself, at any time. You don't need an app for it.`,
    button: 'Delete my account',
    how: 'How it works',
    steps: [
      'Press the button above and sign in, with your email and password or with Google.',
      'Check that it is the right account, then press "Delete for good".',
      'Your account is deleted at once, and every phone that used it is signed out.',
    ],
    inGame: 'You can also do it while you play: on the join page open "My account", then "Delete my account".',
    what: 'What we delete',
    gone: [
      'Your email address',
      'Your password (we only have it in a scrambled form)',
      'Your date of birth',
      'Your name and character',
      'The link to your Google account, if you used Google',
      'The dates when you created the account and last signed in',
      'Hush Pro, if you have it',
      'Reports about you from other players, if there are any',
    ],
    copies:
      'Our database provider keeps automatic safety copies. Your information disappears from those within 30 days. We keep nothing else that says who you are.',
    undo: 'This cannot be undone. You can create a new account later.',
    help: "Can't sign in?",
    helpText: 'Write to us from the email address of the account and ask us to delete it. We answer within 30 days:',
    loading: 'One moment…',
    tryAgain: 'Try again',
    done: 'Your account is deleted',
    doneNote: 'Thank you for playing. You are welcome back any time.',
    home: 'To the home page',
  },
  {
    title: 'احذف حسابك',
    lead: 'يمكنك حذف حسابك في هش بارتي بنفسك في أي وقت، ولا تحتاج إلى أي تطبيق لذلك.',
    button: 'احذف حسابي',
    how: 'كيف يتم ذلك',
    steps: [
      'اضغط الزر أعلاه وسجّل الدخول ببريدك الإلكتروني وكلمة المرور، أو باستخدام Google.',
      'تأكد أنه الحساب الصحيح، ثم اضغط «احذفه نهائيًا».',
      'يُحذف حسابك فورًا، ويُسجَّل خروج كل هاتف كان يستخدمه.',
    ],
    inGame: 'يمكنك أيضًا حذفه أثناء اللعب: افتح «حسابي» من صفحة الدخول إلى الغرفة، ثم «احذف حسابي».',
    what: 'ما الذي نحذفه',
    gone: [
      'بريدك الإلكتروني',
      'كلمة المرور (وهي محفوظة لدينا بشكل مشفّر فقط)',
      'تاريخ ميلادك',
      'اسمك وشخصيتك',
      'الربط بحسابك في Google، إن استخدمته',
      'تاريخ إنشاء الحساب وتاريخ آخر تسجيل دخول',
      'خطة برو، إن كانت لديك',
      'بلاغات اللاعبين الآخرين عنك، إن وُجدت',
    ],
    copies: 'يحتفظ مزوّد قاعدة البيانات بنسخ احتياطية تلقائية، وتختفي منها بياناتك خلال 30 يومًا. ولا نحتفظ بأي شيء آخر يدل عليك.',
    undo: 'لا يمكن التراجع عن الحذف. ويمكنك إنشاء حساب جديد لاحقًا.',
    help: 'لا تستطيع تسجيل الدخول؟',
    helpText: 'راسلنا من البريد الإلكتروني الخاص بالحساب واطلب منا حذفه. نرد خلال 30 يومًا:',
    loading: 'لحظة من فضلك…',
    tryAgain: 'حاول مجددًا',
    done: 'حُذف حسابك',
    doneNote: 'شكرًا لأنك لعبت معنا. أهلًا بك في أي وقت.',
    home: 'إلى الصفحة الرئيسية',
  },
);

/** /delete-account */
export function DeleteAccount() {
  const t = useTexts(TEXT);
  return (
    <Page title={t.title}>
      <p>{t.lead}</p>
      <p>
        <a className="button danger page-button" href={DELETE_NOW}>
          {t.button}
        </a>
      </p>
      <h2>{t.how}</h2>
      <ol>
        {t.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p>{t.inGame}</p>
      <h2>{t.what}</h2>
      <ul>
        {t.gone.map((thing) => (
          <li key={thing}>{thing}</li>
        ))}
      </ul>
      <p>{t.copies}</p>
      <p>
        <strong>{t.undo}</strong>
      </p>
      <h2>{t.help}</h2>
      <p>
        {t.helpText} {mail}
      </p>
    </Page>
  );
}

/** /delete-account/now */
export function DeleteAccountNow() {
  const t = useTexts(TEXT);
  const failureText = useTexts(ACCOUNT_TEXT).failure;
  const [status, setStatus] = useState<AccountStatus | 'loading' | 'deleted'>('loading');
  const [failure, setFailure] = useState<AccountFailure | null>(null);
  const load = useCallback(() => {
    setFailure(null);
    setStatus('loading');
    accountStatus().then(setStatus, (error: unknown) => setFailure(failureOf(error)));
  }, []);
  useEffect(() => {
    document.title = `${t.title} · ${APP_NAME}`;
  }, [t]);
  useEffect(load, [load]);

  if (status === 'deleted') {
    return (
      <main className="screen">
        <h1 className="signin-title">{t.done}</h1>
        <p className="hint">{t.doneNote}</p>
        <a className="button page-button" href="/">
          {t.home}
        </a>
      </main>
    );
  }
  if (status === 'loading') {
    return (
      <main className="screen">
        {failure ? (
          <>
            <p className="hint" role="alert">
              {failureText[failure]}
            </p>
            <button className="button" onClick={load}>
              {t.tryAgain}
            </button>
          </>
        ) : (
          <p className="hint">{t.loading}</p>
        )}
      </main>
    );
  }
  if (!status.me) {
    const signedIn = (me: AccountInfo) => setStatus({ google: status.google, email: status.email, me });
    return <SignIn roomCode="" back={DELETE_NOW} first="signin" ways={status} failure={failure} onSignedIn={signedIn} />;
  }
  return (
    <DeleteConfirm
      email={status.me.email}
      onKeep={() => location.assign(INFO)}
      onDeleted={() => {
        forgetPlayer();
        setStatus('deleted');
      }}
      onSignedOut={() => {
        setFailure('SIGN_IN');
        setStatus({ google: status.google, email: status.email, me: null });
      }}
    />
  );
}

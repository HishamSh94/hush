// "My account" (from the join form): name, character, sign out, delete the account.
import { useEffect, useState, type FormEvent } from 'react';
import { PLAYER_NAME_MAX, checkPlayerName, type AccountInfo, type AccountSecurity } from '@hush/shared';
import { texts, useLanguage, useTexts } from '@hush/sdk/language';
import { AvatarPicker } from './AvatarPicker.tsx';
import { accountSecurity, deleteAccount, failureOf, saveProfile, setTwoStep, signOut, type AccountFailure } from './account.ts';
import { ACCOUNT_TEXT } from './SignIn.tsx';

const TEXT = texts(
  {
    title: 'My account',
    back: 'Back',
    name: 'Your name',
    character: 'Your character',
    save: 'Save',
    twoStep: 'Two-step sign-in',
    twoStepHelp: 'After your password, we also email you a code. Safer if someone learns your password.',
    pro: (until: string) => `You have Hush Pro until ${until}.`,
    signOut: 'Sign out on this phone',
    remove: 'Delete my account',
    removeTitle: 'Delete your account?',
    removeNote: 'We delete your email, password, date of birth, name and character for good. This cannot be undone.',
    removeYes: 'Delete for good',
    keep: 'Keep my account',
  },
  {
    title: 'حسابي',
    back: 'رجوع',
    name: 'اسمك',
    character: 'شخصيتك',
    save: 'احفظ',
    twoStep: 'الدخول بخطوتين',
    twoStepHelp: 'بعد كلمة المرور نرسل إليك رمزًا بالبريد الإلكتروني أيضًا. أكثر أمانًا إذا عرف أحد كلمة مرورك.',
    pro: (until) => `لديك خطة برو حتى ${until}.`,
    signOut: 'سجّل الخروج من هذا الهاتف',
    remove: 'احذف حسابي',
    removeTitle: 'حذف حسابك؟',
    removeNote: 'سنحذف بريدك الإلكتروني وكلمة المرور وتاريخ ميلادك واسمك وشخصيتك نهائيًا. لا يمكن التراجع عن ذلك.',
    removeYes: 'احذفه نهائيًا',
    keep: 'أبقِ حسابي',
  },
);

interface Props {
  me: AccountInfo;
  onChanged: (me: AccountInfo) => void;
  /** Signed out or deleted. */
  onGone: () => void;
  onClose: () => void;
}

export function MyAccount({ me, onChanged, onGone, onClose }: Props) {
  const t = useTexts(TEXT);
  const failureText = useTexts(ACCOUNT_TEXT).failure;
  const language = useLanguage();
  const [name, setName] = useState(me.name ?? '');
  const [avatar, setAvatar] = useState(me.avatar);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<AccountFailure | null>(null);
  const [security, setSecurity] = useState<AccountSecurity | null>(null);
  // Not loaded: the switch just stays away.
  useEffect(() => void accountSecurity().then(setSecurity, () => undefined), []);

  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await task();
    } catch (error) {
      const reason = failureOf(error);
      if (reason === 'SIGN_IN') return onGone(); // signed out or deleted from another phone
      setFailure(reason);
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const checked = checkPlayerName(name);
    if (!checked.ok) return setFailure('BAD_NAME');
    void run(async () => {
      onChanged(await saveProfile({ name: checked.name, ...(avatar ? { avatar } : {}) }));
      onClose();
    });
  }

  const alert = failure && (
    <p className="alert" role="alert">
      {failureText[failure]}
    </p>
  );

  if (deleting) return <DeleteConfirm email={me.email} onKeep={() => setDeleting(false)} onDeleted={onGone} onSignedOut={onGone} />;

  return (
    <main className="screen">
      <form className="join-form" onSubmit={save} noValidate>
        <div className="signin-head">
          <button data-back type="button" className="setup-back" onClick={onClose} aria-label={t.back}>
            <span aria-hidden="true">{language === 'ar' ? '›' : '‹'}</span>
          </button>
          <h1>{t.title}</h1>
        </div>
        <p className="sent-to">
          <bdi dir="ltr">{me.email}</bdi>
        </p>
        {me.proUntil && (
          <p className="account-pro">
            <span className="tag pro">Pro</span> {t.pro(new Date(me.proUntil).toLocaleDateString(language === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}
          </p>
        )}
        <label className="field">
          <span className="label">{t.name}</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            dir="auto"
            autoComplete="nickname"
            autoCorrect="off"
            spellCheck={false}
            maxLength={PLAYER_NAME_MAX * 4}
            enterKeyHint="done"
          />
        </label>
        <div className="field">
          <span className="label">{t.character}</span>
          <AvatarPicker value={avatar} onPick={setAvatar} label={t.character} />
        </div>
        {security?.password && (
          <div className="field">
            <button
              type="button"
              className="night-toggle"
              role="switch"
              aria-checked={security.twoStep}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  setSecurity(await setTwoStep(!security.twoStep));
                  setBusy(false);
                })
              }
            >
              {t.twoStep}
              <span className="switch" aria-hidden="true">
                <span className="knob" />
              </span>
            </button>
            <span className="help">{t.twoStepHelp}</span>
          </div>
        )}
        {alert}
        <button className="button" type="submit" disabled={busy || name.trim() === ''}>
          {t.save}
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await signOut();
              onGone();
            })
          }
        >
          {t.signOut}
        </button>
        <button type="button" className="switch-link plain danger-link" onClick={() => setDeleting(true)}>
          {t.remove}
        </button>
      </form>
    </main>
  );
}

/** The last question before an account is deleted (also on the public page /delete-account). */
export function DeleteConfirm({
  email,
  onKeep,
  onDeleted,
  onSignedOut,
}: {
  email: string;
  onKeep: () => void;
  onDeleted: () => void;
  /** The session ended meanwhile (signed out or deleted from another phone). */
  onSignedOut: () => void;
}) {
  const t = useTexts(TEXT);
  const failureText = useTexts(ACCOUNT_TEXT).failure;
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<AccountFailure | null>(null);

  async function remove() {
    setBusy(true);
    setFailure(null);
    try {
      await deleteAccount();
    } catch (error) {
      const reason = failureOf(error);
      if (reason === 'SIGN_IN') return onSignedOut();
      setFailure(reason);
      setBusy(false);
      return;
    }
    onDeleted();
  }

  return (
    <main className="screen">
      <div className="join-form">
        <h1 className="signin-title">{t.removeTitle}</h1>
        <p className="sent-to">
          <bdi dir="ltr">{email}</bdi>
        </p>
        <p className="sent-to">{t.removeNote}</p>
        {failure && (
          <p className="alert" role="alert">
            {failureText[failure]}
          </p>
        )}
        <button type="button" className="button" onClick={onKeep} disabled={busy} autoFocus>
          {t.keep}
        </button>
        <button type="button" className="button danger" disabled={busy} onClick={() => void remove()}>
          {t.removeYes}
        </button>
      </div>
    </main>
  );
}

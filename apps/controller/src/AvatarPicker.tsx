// Big buttons, one per avatar, five in a row. Used on the join form and in the player menu.
import { AVATARS, type AvatarId } from '@hush/shared';
import { Avatar } from '@hush/theme/avatar';
import { useLanguage } from '@hush/sdk/language';

/** The characters' names in Arabic (for screen readers). */
const ARABIC_NAMES: Record<AvatarId, string> = {
  curly: 'شعر مجعّد',
  cap: 'قبعة ولحية',
  glasses: 'نظارات',
  'long-hair': 'شعر طويل',
  hijab: 'حجاب',
  buns: 'كعكتا شعر',
  shemagh: 'شماغ ونظارات شمسية',
  cat: 'قطة',
  robot: 'روبوت',
};

interface Props {
  value: AvatarId | null;
  onPick: (avatar: AvatarId) => void;
  /** Name of the group for screen readers. */
  label: string;
}

export function AvatarPicker({ value, onPick, label }: Props) {
  const language = useLanguage();
  return (
    <div className="avatar-picker" role="radiogroup" aria-label={label}>
      {AVATARS.map((a) => (
        <button
          key={a.id}
          type="button"
          role="radio"
          aria-checked={value === a.id}
          aria-label={language === 'ar' ? ARABIC_NAMES[a.id] : a.name}
          className={value === a.id ? 'avatar-choice picked' : 'avatar-choice'}
          onClick={() => onPick(a.id)}
        >
          <Avatar avatar={a.id} size="100%" decorative />
        </button>
      ))}
    </div>
  );
}

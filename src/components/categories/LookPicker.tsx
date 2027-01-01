import { autoColorSlot, CATEGORY_ICON_CHOICES, categoryStyle, type Look } from '@/theme/categoryStyle';
import { CATEGORY_COLOR_COUNT, CATEGORY_COLOR_NAMES, categoryColor, tint } from '@/theme/tokens';
import { Icon } from '@/components/ui/Icon';
import { t } from '@/i18n/t';

const SLOTS = Array.from({ length: CATEGORY_COLOR_COUNT }, (_, i) => i);
const iconLabel = (icon: string) => icon.replace(/([A-Z])/g, ' $1').toLowerCase();

const choiceClass = (picked: boolean) =>
  `inline-flex items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
    picked ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface' : 'hover:scale-110'
  }`;

// Pick a category's icon and colour, or leave either to come from its name ("Auto").
export function LookPicker({ name, look, onChange }: { name: string; look: Look; onChange: (look: Look) => void }) {
  const auto = categoryStyle(name || '?');
  const color = look.colorSlot === undefined ? auto.color : categoryColor(look.colorSlot);
  const icon = look.icon ?? auto.icon;
  const autoSlot = autoColorSlot(name || '?');

  return (
    <div className="space-y-3 rounded-control bg-raised/50 p-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="inline-flex size-12 shrink-0 items-center justify-center rounded-full" style={{ color, backgroundColor: tint(color, 16) }}>
          <Icon name={icon} className="size-6" />
        </span>
        <p className="text-xs text-fg-muted">{t('Auto picks an icon and colour from the name; anything you choose here is kept when you rename it.')}</p>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-medium text-fg-muted">{t('Colour')}</legend>
        <div role="radiogroup" aria-label={t('Colour')} className="flex flex-wrap gap-2">
          <button
            type="button" role="radio" aria-checked={look.colorSlot === undefined}
            aria-label={t('Auto ({name})', { name: t(CATEGORY_COLOR_NAMES[autoSlot]).toLowerCase() })} title={t('Auto')}
            onClick={() => onChange({ ...look, colorSlot: undefined })}
            className={`${choiceClass(look.colorSlot === undefined)} size-7 text-3xs font-semibold text-canvas`}
            style={{ backgroundColor: categoryColor(autoSlot) }}
          >
            A
          </button>
          {SLOTS.map((slot) => (
            <button
              key={slot} type="button" role="radio" aria-checked={look.colorSlot === slot}
              aria-label={t(CATEGORY_COLOR_NAMES[slot])} title={t(CATEGORY_COLOR_NAMES[slot])}
              onClick={() => onChange({ ...look, colorSlot: slot })}
              className={`${choiceClass(look.colorSlot === slot)} size-7`}
              style={{ backgroundColor: categoryColor(slot) }}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-xs font-medium text-fg-muted">{t('Icon')}</legend>
        <div role="radiogroup" aria-label={t('Icon')} className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1.5">
          <button
            type="button" role="radio" aria-checked={look.icon === undefined} aria-label={t('Auto ({name})', { name: iconLabel(auto.icon) })} title={t('Auto')}
            onClick={() => onChange({ ...look, icon: undefined })}
            className={`${choiceClass(look.icon === undefined)} size-9 text-xs font-semibold`}
            style={{ color, backgroundColor: tint(color, 16) }}
          >
            A
          </button>
          {CATEGORY_ICON_CHOICES.map((choice) => (
            <button
              key={choice} type="button" role="radio" aria-checked={look.icon === choice}
              aria-label={iconLabel(choice)} title={iconLabel(choice)}
              onClick={() => onChange({ ...look, icon: choice })}
              className={`${choiceClass(look.icon === choice)} size-9`}
              style={{ color, backgroundColor: tint(color, look.icon === choice ? 24 : 10) }}
            >
              <Icon name={choice} className="size-4.5" />
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

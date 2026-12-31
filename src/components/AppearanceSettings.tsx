import { useState } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icons';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { CATEGORY_COLOR_COUNT, CATEGORY_COLOR_NAMES } from '@/theme/tokens';
import {
  CUSTOM_COLORS, applyAppearance, contrast, currentColor, loadAppearance, saveAppearance,
  type Appearance, type CustomColor, type CustomTheme, type ThemeBase, type ThemeMode,
} from '@/theme/appearance';

const MODES: { mode: ThemeMode; label: string; detail: string; icon: IconName }[] = [
  { mode: 'system', label: 'System', detail: 'Follows this device', icon: 'monitor' },
  { mode: 'light', label: 'Light', detail: 'Light page, dark text', icon: 'sun' },
  { mode: 'dark', label: 'Dark', detail: 'Dark page, light text', icon: 'moon' },
  { mode: 'custom', label: 'Custom', detail: 'Your own colours', icon: 'palette' },
];

const COLOR_LABELS: Record<CustomColor, { label: string; detail: string }> = {
  accent: { label: 'Accent', detail: 'Buttons, links and the active tab' },
  canvas: { label: 'Background', detail: 'The page behind the cards' },
  surface: { label: 'Cards', detail: 'Cards, sheets and the sidebar' },
  fg: { label: 'Text', detail: 'Headings, amounts and body text' },
};

/** Below these, text or buttons get hard to read. */
const MIN_TEXT_CONTRAST = 4.5;
const MIN_ACCENT_CONTRAST = 3;

// Light, dark, the device's setting, or a custom theme: pick a base and set
// the accent, background, card and text colours. Kept on this device.
export function AppearanceSettings() {
  const [appearance, setAppearance] = useState<Appearance>(loadAppearance);

  function update(next: Appearance) {
    applyAppearance(next);
    saveAppearance(next);
    setAppearance(next);
  }
  const updateCustom = (custom: CustomTheme) => update({ ...appearance, custom });

  return (
    <ToolPage title="Appearance" width="max-w-xl">
      <div className="space-y-5 p-5">
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-fg">Theme</h3>
          <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MODES.map(({ mode, label, detail, icon }) => {
              const on = appearance.mode === mode;
              return (
                <button
                  key={mode} type="button" role="radio" aria-checked={on}
                  onClick={() => update({ ...appearance, mode })}
                  className={`flex flex-col items-start gap-2 rounded-control border p-3 text-left transition-colors ${
                    on ? 'border-accent bg-accent/10' : 'border-line hover:bg-raised'}`}
                >
                  <Icon name={icon} className={`size-5 ${on ? 'text-accent' : 'text-fg-muted'}`} />
                  <span>
                    <span className="block text-sm font-medium text-fg">{label}</span>
                    <span className="block text-xs text-fg-muted">{detail}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-fg-muted">Saved on this device.</p>
        </section>

        {appearance.mode === 'custom' && <CustomThemeEditor custom={appearance.custom} onChange={updateCustom} />}
      </div>
    </ToolPage>
  );
}

function CustomThemeEditor({ custom, onChange }: { custom: CustomTheme; onChange: (custom: CustomTheme) => void }) {
  const set = (key: CustomColor, value: string | undefined) => {
    const next = { ...custom };
    if (value) next[key] = value; else delete next[key];
    onChange(next);
  };
  const changed = CUSTOM_COLORS.some((key) => custom[key]);

  // Read from the page, where the theme is already applied.
  const fg = currentColor('fg');
  const warnings = [
    contrast(fg, currentColor('surface')) < MIN_TEXT_CONTRAST && 'Text is hard to read on the cards.',
    contrast(fg, currentColor('canvas')) < MIN_TEXT_CONTRAST && 'Text is hard to read on the background.',
    contrast(currentColor('accent'), currentColor('surface')) < MIN_ACCENT_CONTRAST && 'The accent is hard to see on the cards.',
  ].filter((w): w is string => !!w);

  return (
    <section className="space-y-4 border-t border-line pt-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-fg">Custom theme</h3>
        {changed && <Button variant="ghost" size="sm" onClick={() => onChange({ base: custom.base })}>Reset colours</Button>}
      </div>

      <div className="space-y-1.5">
        <p className="text-xs text-fg-muted">Start from</p>
        <Segmented<ThemeBase>
          label="Start from" value={custom.base} onChange={(base) => onChange({ ...custom, base })}
          options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]}
        />
      </div>

      <AccentPresets selected={custom.accent} onPick={(hex) => set('accent', hex)} />

      <ul className="divide-y divide-line">
        {CUSTOM_COLORS.map((key) => (
          <li key={key} className="flex items-center gap-3 py-2.5">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="color" value={currentColor(key)} onChange={(e) => set(key, e.target.value)}
                aria-label={`${COLOR_LABELS[key].label} colour`}
                className="size-9 shrink-0 cursor-pointer appearance-none rounded-full border border-line-strong bg-transparent p-0 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-fg">{COLOR_LABELS[key].label}</span>
                <span className="block truncate text-xs text-fg-muted">{custom[key] ? custom[key].toUpperCase() : COLOR_LABELS[key].detail}</span>
              </span>
            </label>
            {custom[key] && <Button variant="ghost" size="sm" onClick={() => set(key, undefined)}>Default</Button>}
          </li>
        ))}
      </ul>

      {warnings.length > 0 && (
        <div role="status" className="rounded-control bg-warning/10 px-3.5 py-3 text-sm text-warning">
          {warnings.map((w) => <p key={w}>{w}</p>)}
        </div>
      )}

      <Preview />
    </section>
  );
}

/** The category colours as ready-made accents. */
function AccentPresets({ selected, onPick }: { selected: string | undefined; onPick: (hex: string) => void }) {
  const presets = Array.from({ length: CATEGORY_COLOR_COUNT }, (_, i) => ({
    name: CATEGORY_COLOR_NAMES[i],
    hex: currentColor(`cat-${i + 1}`),
  }));
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-fg-muted">Accent presets</p>
      <div role="radiogroup" aria-label="Accent presets" className="flex flex-wrap gap-2">
        {presets.map(({ name, hex }) => {
          const on = selected === hex;
          return (
            <button
              key={name} type="button" role="radio" aria-checked={on} aria-label={name} title={name}
              onClick={() => onPick(hex)} style={{ backgroundColor: hex }}
              className={`size-7 rounded-full transition-transform hover:scale-110 ${on ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface' : ''}`}
            />
          );
        })}
      </div>
    </div>
  );
}

/** A small sample of the app in the current colours. */
function Preview() {
  return (
    <div aria-hidden className="space-y-2 rounded-card bg-canvas p-3">
      <p className="text-xs font-medium text-fg-muted">Preview</p>
      <div className="rounded-control bg-surface p-3 shadow-pop">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-fg">Groceries</span>
          <span className="money text-sm font-semibold text-fg">1.240 ден</span>
        </div>
        <p className="text-xs text-fg-muted">Vero market · today</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
          <div className="h-full w-2/3 rounded-full bg-accent" />
        </div>
        <div className="mt-3 flex gap-2">
          <span className="rounded-control bg-accent px-3 py-1.5 text-xs font-medium text-on-accent">Add entry</span>
          <span className="rounded-control border border-line px-3 py-1.5 text-xs text-fg">Cancel</span>
        </div>
      </div>
    </div>
  );
}

import { t } from '@/i18n/t';
// The one loading indicator. `page` fills the screen, `block` centres it in a
// box of the given height (a Tailwind class such as "h-40").
export function Spinner({ variant = 'block', height = 'h-40' }: { variant?: 'page' | 'block'; height?: string }) {
  const dot = (
    <div
      role="status"
      aria-label={t('Loading')}
      className={`${variant === 'page' ? 'w-6 h-6' : 'w-5 h-5'} border-2 border-accent border-t-transparent rounded-full animate-spin`}
    />
  );
  if (variant === 'page') {
    return <div className="min-h-screen bg-canvas flex items-center justify-center">{dot}</div>;
  }
  return <div className={`flex items-center justify-center ${height}`}>{dot}</div>;
}

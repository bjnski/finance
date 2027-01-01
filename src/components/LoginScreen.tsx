import { GoogleLogo } from '@/components/ui/GoogleLogo';
import { BrandLogo } from '@/components/layout/BrandMark';
import { t } from '@/i18n/t';

interface LoginScreenProps {
  onSignIn: () => void;
  error?: string | null;
}

export function LoginScreen({ onSignIn, error }: LoginScreenProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4 font-sans">
      <div className="w-full max-w-sm">
        <div className="rounded-card bg-surface px-7 pb-7 pt-8 shadow-pop">
          <BrandLogo className="size-12" />
          <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.02em] text-fg">{t('Our budget')}</h1>
          <p className="mt-2 text-body leading-relaxed text-fg-muted">
            {t('One budget for the two of you: income, spending and savings, in denars and always in sync.')}
          </p>

          <button
            onClick={onSignIn}
            className="mt-7 flex h-12 w-full items-center justify-center gap-3 rounded-control bg-raised px-4 text-body font-medium text-fg transition-colors hover:bg-line-strong"
          >
            <GoogleLogo />
            {t('Continue with Google')}
          </button>

          {error && (
            <div className="mt-4 rounded-control bg-danger/10 px-3.5 py-3 text-left">
              <p className="mb-1 text-sm text-danger">{t('Sign-in didn’t work. Try again.')}</p>
              <p className="wrap-break-word text-xs leading-relaxed text-danger/80">{error}</p>
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-fg-muted">
          {t('Sign in to start a household or join one.')}
        </p>
      </div>
    </div>
  );
}

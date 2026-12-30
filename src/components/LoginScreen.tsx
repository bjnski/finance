import { GoogleLogo } from '@/components/ui/GoogleLogo';

interface LoginScreenProps {
  onSignIn: () => void;
  error?: string | null;
}

export function LoginScreen({ onSignIn, error }: LoginScreenProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4 font-sans">
      <div className="w-full max-w-sm">
        <div className="rounded-card bg-surface px-7 pb-7 pt-8 shadow-pop">
          <div className="flex size-11 items-center justify-center rounded-control bg-accent text-[22px] font-semibold leading-none text-on-accent" aria-hidden>
            д
          </div>
          <h1 className="mt-6 text-[30px] font-semibold leading-tight tracking-[-0.02em] text-fg">Our budget</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">
            One budget for the two of you: income, spending and savings, in denars and always in sync.
          </p>

          <button
            onClick={onSignIn}
            className="mt-7 flex h-12 w-full items-center justify-center gap-3 rounded-control bg-raised px-4 text-[15px] font-medium text-fg transition-colors hover:bg-line-strong"
          >
            <GoogleLogo />
            Continue with Google
          </button>

          {error && (
            <div className="mt-4 rounded-control bg-danger/10 px-3.5 py-3 text-left">
              <p className="mb-1 text-sm text-danger">Sign-in didn’t work. Try again, or check you’re using a household member’s Google account.</p>
              <p className="wrap-break-word text-xs leading-relaxed text-danger/80">{error}</p>
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-fg-muted">
          Only household members can sign in.
        </p>
      </div>
    </div>
  );
}

import { Guilloche } from './overview/Guilloche';

interface LoginScreenProps {
  onSignIn: () => void;
  error?: string | null;
}

export function LoginScreen({ onSignIn, error }: LoginScreenProps) {
  return (
    <div className="min-h-screen bg-paper font-sans flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="relative overflow-hidden rounded-[22px] bg-note px-7 pt-7 pb-6 text-white shadow-[0_20px_50px_rgba(14,43,35,0.28)]">
          <Guilloche className="pointer-events-none absolute -right-20 -top-16 h-72 w-72 text-[#6FA08A] opacity-50" />
          <div className="relative">
            <div className="w-10 h-10 rounded-[11px] bg-white/10 flex items-center justify-center fig text-[22px] leading-none text-brass" aria-hidden>
              д
            </div>
            <h1 className="fig text-[34px] font-medium leading-tight mt-5">Our budget</h1>
            <p className="text-[15px] text-[#CFE0D7] leading-relaxed mt-2">
              One budget for the two of you: income, spending and savings, in denars and always in sync.
            </p>
          <button
            onClick={onSignIn}
            className="mt-7 w-full flex items-center justify-center gap-3 px-4 h-12 bg-panel text-ink text-[15px] font-medium rounded-xl hover:bg-white transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden>
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          {error && (
            <div className="mt-4 rounded-xl bg-[#F2B8C1]/15 px-3.5 py-3 text-left">
              <p className="text-sm text-[#F6CBD2] mb-1">Sign-in didn’t work. Try again, or check you’re using a household member’s Google account.</p>
              <p className="text-xs text-[#F6CBD2]/80 break-words leading-relaxed">{error}</p>
            </div>
          )}
          </div>
        </div>

        <p className="text-center text-xs text-ink-soft mt-4">
          Only household members can sign in.
        </p>
      </div>
    </div>
  );
}

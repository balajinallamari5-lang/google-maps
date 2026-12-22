import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { AppPage } from '../../types/travel.ts';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot-password';
  onGoogleSignIn: () => Promise<void>;
  onContinueDemo: () => void;
  onNavigate: (page: AppPage) => void;
  error?: string | null;
}

export function AuthPage({ mode, onGoogleSignIn, onContinueDemo, onNavigate, error }: AuthPageProps) {
  const title =
    mode === 'register'
      ? 'Create your Google Maps AI account'
      : mode === 'forgot-password'
        ? 'Account Access & Recovery'
        : 'Sign in to Google Maps AI';

  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-lg font-bold text-[#0B192C]"
          >
            Google Maps AI
          </button>
          <h1 className="mt-4 font-display text-2xl font-bold text-[#0B192C]">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {mode === 'forgot-password'
              ? 'Authentication uses Google Sign-In via Firebase Authentication. Recover your password directly through your Google Account security settings.'
              : 'One authoritative sign-in flow powered by Firebase Authentication protects your PostgreSQL trips, favorites, and chat history.'}
          </p>
        </div>

        {error && (
          <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => void onGoogleSignIn()}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            Continue with Google
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onContinueDemo}
            className="w-full py-2.5 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Explore in Demo Mode
          </button>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
          <span>Tokens are verified on the server for every database mutation.</span>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
          {mode !== 'login' ? (
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-[#0B5FFF]">
              Back to Sign In
            </button>
          ) : (
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-[#0B5FFF]">
              New here? Create account
            </button>
          )}
          <button type="button" onClick={() => onNavigate('forgot-password')} className="hover:text-[#0B5FFF]">
            Account help
          </button>
        </div>
      </div>
    </div>
  );
}

import { Compass } from 'lucide-react';
import type { AppPage } from '../../types/travel.ts';

export function NotFoundPage({ onNavigate }: { onNavigate: (page: AppPage) => void }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8">
      <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-500 mb-4">
        <Compass className="w-7 h-7" />
      </div>
      <p className="font-mono text-xs font-semibold text-[#0B5FFF]">404</p>
      <h1 className="mt-1 font-display text-2xl font-bold text-[#0B192C]">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600 max-w-sm">
        That route does not exist in this workspace. Return home or jump straight to your travel dashboard.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
        >
          Go Home
        </button>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="px-4 py-2 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg"
        >
          Open Dashboard
        </button>
      </div>
    </div>
  );
}

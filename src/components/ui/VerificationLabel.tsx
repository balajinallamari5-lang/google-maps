import { CheckCircle2, Info, Sparkles, AlertCircle } from 'lucide-react';
import type { VerificationStatus } from '../../types/travel.ts';

interface VerificationLabelProps {
  status?: VerificationStatus;
  className?: string;
}

/**
 * Clean unboxed inline verification label (adheres to zero-pill design discipline).
 */
export function VerificationLabel({ status = 'unverified', className = '' }: VerificationLabelProps) {
  if (status === 'verified_google_maps') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 whitespace-nowrap ${className}`}>
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Verified Google Maps
      </span>
    );
  }
  if (status === 'ai_suggestion') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#0B5FFF] whitespace-nowrap ${className}`}>
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        AI suggestion
      </span>
    );
  }
  if (status === 'demo_sample') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap ${className}`}>
        <Info className="w-3.5 h-3.5 shrink-0" />
        Demo sample
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap ${className}`}>
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      Unverified
    </span>
  );
}

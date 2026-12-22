import type { BudgetBreakdown, CurrencyCode } from '../types/travel.ts';

export interface BudgetInput {
  totalBudget: number;
  transportation: number;
  accommodation: number;
  food: number;
  activities: number;
  other: number;
  currency?: CurrencyCode;
}

/**
 * Deterministic arithmetic budget calculation service.
 * Ensures totals and remaining budgets never rely on LLM math.
 */
export function calculateBudget(input: BudgetInput): BudgetBreakdown {
  const safeNum = (val: unknown) => {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  };

  const totalBudget = safeNum(input.totalBudget);
  const transportation = safeNum(input.transportation);
  const accommodation = safeNum(input.accommodation);
  const food = safeNum(input.food);
  const activities = safeNum(input.activities);
  const other = safeNum(input.other);
  const currency: CurrencyCode = input.currency ?? 'INR';

  const totalEstimated =
    Math.round((transportation + accommodation + food + activities + other) * 100) / 100;
  const remainingBudget = Math.round((totalBudget - totalEstimated) * 100) / 100;

  return {
    transportation,
    accommodation,
    food,
    activities,
    other,
    totalEstimated,
    totalBudget,
    remainingBudget,
    isOverBudget: remainingBudget < 0,
    currency,
  };
}

export function allocateDefaultBudget(
  totalBudget: number,
  currency: CurrencyCode = 'INR',
): BudgetBreakdown {
  const safeTotal = Number.isFinite(totalBudget) && totalBudget > 0 ? totalBudget : 10000;
  const transportation = Math.round(safeTotal * 0.25);
  const accommodation = Math.round(safeTotal * 0.34);
  const food = Math.round(safeTotal * 0.21);
  const activities = Math.round(safeTotal * 0.12);
  const other = Math.max(0, safeTotal - (transportation + accommodation + food + activities));

  return calculateBudget({
    totalBudget: safeTotal,
    transportation,
    accommodation,
    food,
    activities,
    other,
    currency,
  });
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const localeMap: Record<CurrencyCode, string> = {
    INR: 'en-IN',
    USD: 'en-US',
    EUR: 'de-DE',
    GBP: 'en-GB',
  };
  try {
    return new Intl.NumberFormat(localeMap[currency] ?? 'en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

export function formatVerificationLabel(status: string | undefined): string {
  switch (status) {
    case 'verified_google_maps':
      return 'Verified Google Maps';
    case 'ai_suggestion':
      return 'AI Suggestion (Verify locally)';
    case 'demo_sample':
      return 'Demo Sample Data';
    default:
      return 'Unverified';
  }
}

import React, { useEffect, useState } from 'react';
import { Loader2, Map as MapIcon, Save, Sparkles, Wand2 } from 'lucide-react';
import { allocateDefaultBudget, calculateBudget, formatCurrency } from '../../lib/budget.ts';
import type { BudgetBreakdown, CurrencyCode, TripRecord } from '../../types/travel.ts';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

interface PlanTripPageProps {
  initialSeed?: { origin?: string; destination?: string; budget?: number; durationDays?: number } | null;
  onSaveTrip: (trip: TripRecord) => Promise<void>;
  onOpenOnMap: (origin: string, destination: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAuthenticated: boolean;
}

const INTEREST_OPTIONS = ['Historical', 'Nature', 'Adventure', 'Family', 'Coastal', 'Food', 'Temples', 'Relaxed'];

export function PlanTripPage({
  initialSeed,
  onSaveTrip,
  onOpenOnMap,
  onNotify,
  isAuthenticated,
}: PlanTripPageProps) {
  const [origin, setOrigin] = useState(initialSeed?.origin || 'Nellore');
  const [destination, setDestination] = useState(initialSeed?.destination || 'Bengaluru');
  const [startDate, setStartDate] = useState('2026-03-14');
  const [durationDays, setDurationDays] = useState(initialSeed?.durationDays || 3);
  const [travelers, setTravelers] = useState(2);
  const [budget, setBudget] = useState(initialSeed?.budget || 10000);
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [transport, setTransport] = useState('Road Trip (Car)');
  const [accommodation, setAccommodation] = useState('Budget Hotel');
  const [interests, setInterests] = useState<string[]>(['Historical', 'Nature']);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftTrip, setDraftTrip] = useState<TripRecord | null>(null);
  const [editableBudget, setEditableBudget] = useState<BudgetBreakdown>(() =>
    allocateDefaultBudget(initialSeed?.budget || 10000, 'INR'),
  );

  // Refinement preview (never overwrites without user confirmation)
  const [refineInstruction, setRefineInstruction] = useState('');
  const [refining, setRefining] = useState(false);
  const [pendingRefined, setPendingRefined] = useState<TripRecord | null>(null);

  useEffect(() => {
    if (initialSeed) {
      if (initialSeed.origin) setOrigin(initialSeed.origin);
      if (initialSeed.destination) setDestination(initialSeed.destination);
      if (initialSeed.durationDays) setDurationDays(initialSeed.durationDays);
      if (initialSeed.budget) {
        setBudget(initialSeed.budget);
        setEditableBudget(allocateDefaultBudget(initialSeed.budget, currency));
      }
    }
  }, [initialSeed, currency]);

  const toggleInterest = (tag: string) => {
    setInterests((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  };

  const updateBudgetField = (
    field: 'transportation' | 'accommodation' | 'food' | 'activities' | 'other',
    value: number,
  ) => {
    const next = calculateBudget({
      totalBudget: budget,
      transportation: field === 'transportation' ? value : editableBudget.transportation,
      accommodation: field === 'accommodation' ? value : editableBudget.accommodation,
      food: field === 'food' ? value : editableBudget.food,
      activities: field === 'activities' ? value : editableBudget.activities,
      other: field === 'other' ? value : editableBudget.other,
      currency,
    });
    setEditableBudget(next);
    if (draftTrip) {
      setDraftTrip({ ...draftTrip, budget, currency, budgetBreakdown: next });
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin.trim() || !destination.trim()) {
      setError('Please enter both a starting location and destination.');
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/generate-itinerary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: origin.trim(),
          destination: destination.trim(),
          startDate: startDate || undefined,
          durationDays,
          travelers,
          budget,
          currency,
          interests,
          transportPreference: transport,
          accommodationPreference: accommodation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate itinerary.');
      }
      const generated: TripRecord = data.itinerary;
      setDraftTrip(generated);
      setEditableBudget(generated.budgetBreakdown);
      onNotify('Personalized itinerary generated! Review details before saving.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate itinerary.';
      setError(msg);
      onNotify(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTrip || !refineInstruction.trim()) return;
    setRefining(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/refine-itinerary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentItinerary: { ...draftTrip, budgetBreakdown: editableBudget },
          instruction: refineInstruction.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Refinement failed.');
      }
      setPendingRefined(data.revisedItinerary);
      setRefineInstruction('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refinement failed.');
    } finally {
      setRefining(false);
    }
  };

  const handleConfirmRefinement = () => {
    if (!pendingRefined) return;
    setDraftTrip(pendingRefined);
    setBudget(pendingRefined.budget);
    setDurationDays(pendingRefined.durationDays);
    setEditableBudget(pendingRefined.budgetBreakdown);
    setPendingRefined(null);
    onNotify('Applied refined itinerary draft. Click Save Trip when ready.', 'success');
  };

  const handleSave = async () => {
    if (!draftTrip) return;
    setSaving(true);
    try {
      await onSaveTrip({
        ...draftTrip,
        budget,
        currency,
        budgetBreakdown: editableBudget,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B192C]">
          Plan a Trip
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Generate a structured road trip itinerary with Gemini AI and compute exact expenses with our deterministic budget calculator.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="plan-origin" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Starting Location
              </label>
              <input
                id="plan-origin"
                type="text"
                required
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="plan-dest" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Destination
              </label>
              <input
                id="plan-dest"
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="plan-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Start Date
              </label>
              <input
                id="plan-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="plan-days" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Days
              </label>
              <input
                id="plan-days"
                type="number"
                min={1}
                max={14}
                value={durationDays}
                onChange={(e) => setDurationDays(Math.max(1, Math.min(14, Number(e.target.value) || 1)))}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="plan-travelers" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Travelers
              </label>
              <input
                id="plan-travelers"
                type="number"
                min={1}
                max={20}
                value={travelers}
                onChange={(e) => setTravelers(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="plan-currency" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Currency
              </label>
              <select
                id="plan-currency"
                value={currency}
                onChange={(e) => {
                  const nextCur = e.target.value as CurrencyCode;
                  setCurrency(nextCur);
                  setEditableBudget((b) => calculateBudget({ ...b, totalBudget: budget, currency: nextCur }));
                }}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="plan-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Total Budget ({currency})
              </label>
              <input
                id="plan-budget"
                type="number"
                min={500}
                step={500}
                value={budget}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setBudget(val);
                  setEditableBudget((b) => calculateBudget({ ...b, totalBudget: val, currency }));
                }}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="plan-transport" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Transport Preference
              </label>
              <select
                id="plan-transport"
                value={transport}
                onChange={(e) => setTransport(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              >
                <option>Road Trip (Car)</option>
                <option>SUV Road Trip</option>
                <option>Motorcycle Tour</option>
                <option>Train + Local Transit</option>
                <option>Bus + Cab</option>
              </select>
            </div>
            <div>
              <label htmlFor="plan-stay" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Accommodation
              </label>
              <select
                id="plan-stay"
                value={accommodation}
                onChange={(e) => setAccommodation(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              >
                <option>Budget Hotel</option>
                <option>Mid-range Hotel</option>
                <option>Homestay / Villa</option>
                <option>Hostel</option>
                <option>Resort</option>
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Interests</p>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((tag) => {
                const active = interests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0B5FFF] text-white border-[#0B5FFF]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generating ? 'Generating Itinerary...' : 'Generate AI Itinerary'}
            </button>
            <button
              type="button"
              onClick={() => onOpenOnMap(origin, destination)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <MapIcon className="w-4 h-4" />
              View Route on Map
            </button>
          </div>
        </form>

        {/* Deterministic Budget Calculator Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0B192C]">Smart Budget Calculator</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exact arithmetic calculation (not AI-estimated sums).
            </p>
          </div>

          <div className="space-y-3">
            {(
              [
                ['transportation', 'Transportation'],
                ['accommodation', 'Accommodation'],
                ['food', 'Food & Dining'],
                ['activities', 'Activities & Entry'],
                ['other', 'Other / Contingency'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <label htmlFor={`bud-${key}`} className="text-sm text-slate-600">
                  {label}
                </label>
                <input
                  id={`bud-${key}`}
                  type="number"
                  min={0}
                  step={100}
                  value={editableBudget[key]}
                  onChange={(e) => updateBudgetField(key, Math.max(0, Number(e.target.value) || 0))}
                  className="w-28 px-2.5 py-1.5 text-right text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B5FFF]"
                />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Total Target Budget</span>
              <span className="font-mono font-semibold tabular-nums text-[#0B192C]">
                {formatCurrency(editableBudget.totalBudget, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Total Estimated Cost</span>
              <span className="font-mono font-semibold tabular-nums text-[#0B192C]">
                {formatCurrency(editableBudget.totalEstimated, currency)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-medium text-[#0B192C]">Remaining Budget</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  editableBudget.isOverBudget ? 'text-red-600' : 'text-teal-700'
                }`}
              >
                {formatCurrency(editableBudget.remainingBudget, currency)}
              </span>
            </div>
            {editableBudget.isOverBudget && (
              <p className="text-xs text-red-600 pt-1">
                Over target budget — adjust categories or ask AI to reduce costs below.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Generated Itinerary Display */}
      {draftTrip && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 animate-fade-in">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <VerificationLabel status="ai_suggestion" />
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#0B192C]">{draftTrip.title}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {draftTrip.origin} to {draftTrip.destination} · {draftTrip.durationDays} days · {draftTrip.travelers} travelers · Est. {formatCurrency(editableBudget.totalEstimated, currency)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenOnMap(draftTrip.origin, draftTrip.destination)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
              >
                <MapIcon className="w-4 h-4" />
                Verify Route on Map
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {isAuthenticated ? 'Save Trip to PostgreSQL' : 'Save to Demo Workspace'}
              </button>
            </div>
          </div>

          {/* Conversational Refinement Bar */}
          <form onSubmit={handleRefine} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={refineInstruction}
              onChange={(e) => setRefineInstruction(e.target.value)}
              placeholder='Refine plan, e.g. "Reduce the budget to ₹8,000 and add more nature spots"'
              className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
            />
            <button
              type="submit"
              disabled={refining || !refineInstruction.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0B192C] bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {refining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              Refine Plan
            </button>
          </form>

          {/* Day-wise Cards */}
          <div className="space-y-6">
            {draftTrip.days.map((day) => (
              <div key={day.id} className="border-t border-slate-200 pt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#0B5FFF]">
                      Day {day.dayNumber}
                      {day.date ? ` · ${day.date}` : ''}
                    </span>
                    <h3 className="text-lg font-semibold text-[#0B192C] mt-0.5">{day.title}</h3>
                    <p className="text-sm text-slate-600 mt-1">{day.summary}</p>
                  </div>
                  <span className="font-mono text-sm font-medium text-slate-700 tabular-nums">
                    Day Est. {formatCurrency(day.estimatedCost, currency)}
                  </span>
                </div>

                <div className="mt-4 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {day.places.map((p) => (
                    <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-slate-400 tabular-nums">#{p.visitOrder}</span>
                          <h4 className="text-sm font-semibold text-[#0B192C]">{p.name}</h4>
                          <span className="text-xs text-slate-500">· {p.category}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{p.description}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span>{p.address || draftTrip.destination}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{p.durationMinutes} min</span>
                          <span aria-hidden="true">·</span>
                          <VerificationLabel status={p.verificationStatus} />
                        </div>
                      </div>
                      <span className="font-mono text-sm font-medium text-[#0B192C] tabular-nums shrink-0">
                        {p.estimatedCost === 0 ? 'Free' : formatCurrency(p.estimatedCost, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {draftTrip.travelTips.length > 0 && (
            <div className="bg-[#F7F9FC] border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#0B192C]">Travel Recommendations & Budget Tips</h3>
              <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600 list-disc pl-5">
                {draftTrip.travelTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(pendingRefined)}
        title="Apply Refined Itinerary?"
        description={
          pendingRefined
            ? `Replace the current draft with "${pendingRefined.title}" (${pendingRefined.durationDays} days, target budget ${formatCurrency(pendingRefined.budget, pendingRefined.currency)})? Your saved database trip will not change until you click Save.`
            : ''
        }
        confirmLabel="Apply Revised Plan"
        onConfirm={handleConfirmRefinement}
        onCancel={() => setPendingRefined(null)}
      />
    </div>
  );
}

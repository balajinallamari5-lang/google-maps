import React, { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Loader2,
  Map as MapIcon,
  Plus,
  Search,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../lib/budget.ts';
import type { TripRecord, TripStatus } from '../../types/travel.ts';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

const STATUS_OPTIONS: Array<'All' | TripStatus> = [
  'All',
  'Planned',
  'Upcoming',
  'Ongoing',
  'Completed',
  'Cancelled',
];

interface MyTripsPageProps {
  trips: TripRecord[];
  onSelectTrip: (trip: TripRecord) => void;
  onCreateNew: () => void;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onOpenOnMap: (origin: string, destination: string) => void;
}

export function MyTripsPage({
  trips,
  onSelectTrip,
  onCreateNew,
  onDeleteTrip,
  onOpenOnMap,
}: MyTripsPageProps) {
  const [filterStatus, setFilterStatus] = useState<'All' | TripStatus>('All');
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<TripRecord | null>(null);

  const filtered = trips.filter((t) => {
    const matchStatus = filterStatus === 'All' || t.status === filterStatus;
    const matchQ =
      !query.trim() ||
      t.title.toLowerCase().includes(query.toLowerCase()) ||
      t.destination.toLowerCase().includes(query.toLowerCase()) ||
      t.origin.toLowerCase().includes(query.toLowerCase());
    return matchStatus && matchQ;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B192C]">
            My Trips
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage saved road trips, track status, open interactive maps, and refine itineraries.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Trip
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                filterStatus === s
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by city or title"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B5FFF]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-600">No trips match your current filter.</p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg"
          >
            Plan a Trip
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((t) => (
            <div
              key={t.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#0B192C]">{t.status}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{t.durationDays} days</span>
                    <span aria-hidden="true">·</span>
                    <VerificationLabel status={t.isDemo ? 'demo_sample' : 'ai_suggestion'} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(t)}
                    aria-label={`Delete ${t.title}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTrip(t)}
                  className="mt-2 text-left block group"
                >
                  <h3 className="text-lg font-semibold text-[#0B192C] group-hover:text-[#0B5FFF] transition-colors">
                    {t.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {t.origin} → {t.destination} · {t.travelers} travelers
                  </p>
                </button>
                {t.interests.length > 0 && (
                  <p className="mt-2 text-xs text-slate-500">{t.interests.join(' · ')}</p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-slate-500">Target Budget</p>
                  <p className="font-mono text-sm font-bold text-[#0B192C] tabular-nums">
                    {formatCurrency(t.budget, t.currency)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenOnMap(t.origin, t.destination)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                  >
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTrip(t)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B192C] hover:bg-[#132945] rounded-lg whitespace-nowrap"
                  >
                    Open Itinerary
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete Trip?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.title}" and all of its day-wise stops? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Trip"
        destructive
        onConfirm={async () => {
          if (!pendingDelete) return;
          const id = pendingDelete.id;
          setPendingDelete(null);
          await onDeleteTrip(id);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

interface TripDetailsPageProps {
  trip: TripRecord;
  onBack: () => void;
  onUpdateTrip: (trip: TripRecord) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onSaveSnapshot: (trip: TripRecord) => Promise<void>;
  onOpenOnMap: (origin: string, destination: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function TripDetailsPage({
  trip,
  onBack,
  onUpdateTrip,
  onDeleteTrip,
  onSaveSnapshot,
  onOpenOnMap,
  onNotify,
}: TripDetailsPageProps) {
  const [refineText, setRefineText] = useState('');
  const [refining, setRefining] = useState(false);
  const [pendingRefined, setPendingRefined] = useState<TripRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const budgetChart = [
    { category: 'Transport', amount: trip.budgetBreakdown.transportation },
    { category: 'Stay', amount: trip.budgetBreakdown.accommodation },
    { category: 'Food', amount: trip.budgetBreakdown.food },
    { category: 'Activities', amount: trip.budgetBreakdown.activities },
    { category: 'Other', amount: trip.budgetBreakdown.other },
  ];

  const handleRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineText.trim()) return;
    setRefining(true);
    try {
      const res = await fetch('/api/v1/ai/refine-itinerary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentItinerary: trip,
          instruction: refineText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Refinement failed.');
      setPendingRefined(data.revisedItinerary);
      setRefineText('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to refine itinerary.', 'error');
    } finally {
      setRefining(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B192C]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Trips
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Trip status"
            value={trip.status}
            onChange={(e) => void onUpdateTrip({ ...trip, status: e.target.value as TripStatus })}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B5FFF]"
          >
            {(['Planned', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled'] as TripStatus[]).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void onSaveSnapshot(trip)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Bookmark className="w-3.5 h-3.5" />
            Save Snapshot
          </button>
          <button
            type="button"
            onClick={() => onOpenOnMap(trip.origin, trip.destination)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg whitespace-nowrap"
          >
            <MapIcon className="w-3.5 h-3.5" />
            Open on Map
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete trip"
            className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg border border-slate-200 bg-white"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Overview Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <VerificationLabel status={trip.isDemo ? 'demo_sample' : 'ai_suggestion'} />
        <h1 className="mt-1.5 font-display text-2xl md:text-3xl font-bold text-[#0B192C]">
          {trip.title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {trip.origin} → {trip.destination} · {trip.durationDays} days · {trip.travelers} travelers · {trip.transportPreference} · {trip.accommodationPreference}
        </p>

        {/* Budget Breakdown Chart + Numbers */}
        <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Target Budget</span>
              <span className="font-mono font-semibold tabular-nums text-[#0B192C]">
                {formatCurrency(trip.budgetBreakdown.totalBudget, trip.currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Estimated Total</span>
              <span className="font-mono font-semibold tabular-nums text-[#0B192C]">
                {formatCurrency(trip.budgetBreakdown.totalEstimated, trip.currency)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <span className="font-medium text-[#0B192C]">Remaining</span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  trip.budgetBreakdown.isOverBudget ? 'text-red-600' : 'text-teal-700'
                }`}
              >
                {formatCurrency(trip.budgetBreakdown.remainingBudget, trip.currency)}
              </span>
            </div>
          </div>

          <div className="lg:col-span-2 h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetChart} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v), trip.currency)}
                  contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="amount" fill="#0D9488" radius={[5, 5, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Refine With AI */}
      <form
        onSubmit={handleRefine}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={refineText}
          onChange={(e) => setRefineText(e.target.value)}
          placeholder='Refine itinerary with AI, e.g. "Make day two more relaxed and lower food spend"'
          className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B5FFF]"
        />
        <button
          type="submit"
          disabled={refining || !refineText.trim()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132945] disabled:opacity-50 rounded-lg whitespace-nowrap"
        >
          {refining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          Refine with AI
        </button>
      </form>

      {/* Day-wise Itinerary */}
      <div className="space-y-5">
        {trip.days.map((day) => (
          <div key={day.id} className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs font-semibold text-[#0B5FFF]">
                  Day {day.dayNumber}
                  {day.date ? ` · ${day.date}` : ''}
                </p>
                <h2 className="text-lg font-semibold text-[#0B192C] mt-0.5">{day.title}</h2>
                <p className="text-sm text-slate-600 mt-1">{day.summary}</p>
              </div>
              <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
                Est. {formatCurrency(day.estimatedCost, trip.currency)}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {day.places.map((p) => (
                <div key={p.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">#{p.visitOrder}</span>
                      <h3 className="text-sm font-semibold text-[#0B192C]">{p.name}</h3>
                      <span className="text-xs text-slate-500">· {p.category}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{p.description}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{p.address}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{p.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <VerificationLabel status={p.verificationStatus} />
                    </div>
                  </div>
                  <span className="font-mono text-sm font-medium tabular-nums text-[#0B192C] shrink-0">
                    {p.estimatedCost === 0 ? 'Free' : formatCurrency(p.estimatedCost, trip.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(pendingRefined)}
        title="Overwrite Saved Itinerary?"
        description={
          pendingRefined
            ? `Save the revised "${pendingRefined.title}" (${pendingRefined.durationDays} days, budget ${formatCurrency(pendingRefined.budget, pendingRefined.currency)}) over your current trip?`
            : ''
        }
        confirmLabel="Confirm & Overwrite"
        onConfirm={async () => {
          if (!pendingRefined) return;
          const nextTrip: TripRecord = {
            ...trip,
            title: pendingRefined.title,
            durationDays: pendingRefined.durationDays,
            budget: pendingRefined.budget,
            budgetBreakdown: pendingRefined.budgetBreakdown,
            days: pendingRefined.days,
            travelTips: pendingRefined.travelTips,
            updatedAt: new Date().toISOString(),
          };
          setPendingRefined(null);
          await onUpdateTrip(nextTrip);
        }}
        onCancel={() => setPendingRefined(null)}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Trip?"
        description={`Permanently remove "${trip.title}"? This cannot be undone.`}
        confirmLabel="Delete Trip"
        destructive
        onConfirm={async () => {
          setConfirmDelete(false);
          await onDeleteTrip(trip.id);
          onBack();
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

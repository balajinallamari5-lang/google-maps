import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, MessageSquare, Plus } from 'lucide-react';
import { MONTHLY_EXPENSE_DEMO } from '../../data/demoData.ts';
import { formatCurrency } from '../../lib/budget.ts';
import type { AppPage, ChatConversation, FavoritePlace, TripRecord } from '../../types/travel.ts';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

interface DashboardPageProps {
  userName: string;
  isAuthenticated: boolean;
  trips: TripRecord[];
  favorites: FavoritePlace[];
  conversations: ChatConversation[];
  onNavigate: (page: AppPage) => void;
  onSelectTrip: (trip: TripRecord) => void;
  onSignIn: () => void;
}

const CHART_COLORS = ['#0B5FFF', '#0D9488', '#0B192C', '#3B82F6', '#14B8A6'];

export function DashboardPage({
  userName,
  isAuthenticated,
  trips,
  favorites,
  conversations,
  onNavigate,
  onSelectTrip,
  onSignIn,
}: DashboardPageProps) {
  const upcomingCount = trips.filter((t) => t.status === 'Upcoming' || t.status === 'Planned').length;
  const completedCount = trips.filter((t) => t.status === 'Completed').length;
  const totalEstimatedSpending = trips.reduce((acc, t) => acc + (t.budgetBreakdown?.totalEstimated ?? t.budget), 0);
  const usingDemoRecords = !isAuthenticated || trips.every((t) => t.isDemo);

  const categoryCounts = new globalThis.Map<string, number>();
  trips.forEach((t) => {
    const primary = t.interests[0] || 'Road Trip';
    categoryCounts.set(primary, (categoryCounts.get(primary) ?? 0) + 1);
  });
  const categoryData = Array.from(categoryCounts.entries()).map(([name, value]) => ({ name, value }));

  const expenseChartData = usingDemoRecords
    ? MONTHLY_EXPENSE_DEMO
    : trips.slice(0, 6).map((t) => ({
        month: t.destination.slice(0, 10),
        amount: t.budgetBreakdown?.totalEstimated ?? t.budget,
        trips: 1,
      }));

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {isAuthenticated ? 'Cloud SQL PostgreSQL Account' : 'Demo Preview Workspace'}
            <span className="mx-2" aria-hidden="true">·</span>
            {usingDemoRecords ? 'Showing clearly labelled sample metrics' : 'Showing your saved records'}
          </p>
          <h1 className="mt-1 font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B192C]">
            Welcome back, {userName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              Sign in to Save Data
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('plan-trip')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Plan New Trip
          </button>
        </div>
      </div>

      {/* KPI Strip (clean tabular numerals, zero card sandwiches) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Trips', value: String(trips.length) },
          { label: 'Upcoming & Planned', value: String(upcomingCount) },
          { label: 'Completed Trips', value: String(completedCount) },
          { label: 'Saved Favorites', value: String(favorites.length) },
          { label: 'Est. Total Spend', value: formatCurrency(totalEstimatedSpending, 'INR') },
        ].map((metric) => (
          <div key={metric.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{metric.label}</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#0B192C] tabular-nums">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0B192C]">
                {usingDemoRecords ? 'Monthly Travel Expenses (Demo Data)' : 'Estimated Spend by Destination'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Approximate road trip spending in INR</p>
            </div>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expenseChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(v) => [formatCurrency(Number(v), 'INR'), 'Est. Spend']}
                  contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="amount" fill="#0B5FFF" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <h2 className="text-base font-semibold text-[#0B192C]">Trip Categories</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Primary interest across active trips</p>
          {categoryData.length > 0 ? (
            <>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-auto pt-3 border-t border-slate-100 space-y-1.5">
                {categoryData.map((c, idx) => (
                  <div key={c.name} className="flex items-center justify-between text-xs text-slate-600">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      {c.name}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#0B192C]">{c.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
              Create your first trip to view category breakdown.
            </div>
          )}
        </div>
      </div>

      {/* Recent Trips & Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0B192C]">Recent Trips</h2>
            <button
              type="button"
              onClick={() => onNavigate('my-trips')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5FFF] hover:underline"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {trips.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-600">No trips saved yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('plan-trip')}
                className="mt-3 px-4 py-2 text-sm font-semibold text-white bg-[#0B5FFF] rounded-lg hover:bg-[#0848C7]"
              >
                Create First Trip
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {trips.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTrip(t)}
                  className="w-full text-left py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-[#0B192C]">{t.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{t.origin} to {t.destination}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{t.durationDays} days</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.status}</span>
                      <span aria-hidden="true">·</span>
                      <VerificationLabel status={t.isDemo ? 'demo_sample' : 'ai_suggestion'} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-semibold text-[#0B192C] tabular-nums">
                      {formatCurrency(t.budget, t.currency)}
                    </p>
                    <p className="text-xs text-slate-500">{t.travelers} travelers</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0B192C]">Recent AI Chats</h2>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5FFF] hover:underline"
            >
              Open assistant
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {conversations.length === 0 ? (
            <div className="py-10 text-center">
              <MessageSquare className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-600">No saved conversations yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="mt-3 text-xs font-semibold text-[#0B5FFF] hover:underline"
              >
                Ask AI Travel Assistant
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {conversations.slice(0, 5).map((c) => (
                <li key={c.id} className="py-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('assistant')}
                    className="w-full text-left hover:text-[#0B5FFF] transition-colors"
                  >
                    <p className="text-sm font-medium text-[#0B192C] truncate">{c.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {new Date(c.updatedAt).toLocaleDateString()}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

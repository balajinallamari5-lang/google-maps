import React, { useEffect, useState } from 'react';
import { ExternalLink, Heart, MapPin, Save, Trash2 } from 'lucide-react';
import { formatCurrency } from '../../lib/budget.ts';
import type {
  CurrencyCode,
  FavoritePlace,
  SavedTravelPlan,
  TripRecord,
  UserPreferences,
  UserProfile,
} from '../../types/travel.ts';
import type { MapMarkerItem } from '../maps/GoogleMapsView.tsx';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

export function FavoritesAndSavedPage({
  mode,
  favorites,
  savedPlans,
  onRemoveFavorite,
  onDeletePlan,
  onViewOnMap,
  onOpenTrip,
}: {
  mode: 'saved-places' | 'favorites';
  favorites: FavoritePlace[];
  savedPlans: SavedTravelPlan[];
  onRemoveFavorite: (id: string) => void;
  onDeletePlan: (id: string) => void;
  onViewOnMap: (m: MapMarkerItem) => void;
  onOpenTrip: (t: TripRecord) => void;
}) {
  return (
    <div className="space-y-8 animate-fade-in">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B192C]">
          {mode === 'favorites' ? 'Favorite Destinations' : 'Saved Places & Travel Plans'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Your bookmarked locations and snapshot itineraries saved for future road trips.
        </p>
      </div>

      {/* Favorite Places Grid */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#0B192C]">
          Bookmarked Places ({favorites.length})
        </h2>
        {favorites.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
            No favorite places saved yet. Browse Explore Places or Interactive Map to bookmark destinations.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {favorites.map((fav) => (
              <div key={fav.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">{fav.category}</p>
                    <h3 className="mt-1 text-base font-semibold text-[#0B192C]">{fav.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFavorite(fav.id)}
                    aria-label={`Remove ${fav.name}`}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <Heart className="w-4 h-4 fill-current" />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{fav.address}</p>
                <p className="mt-2 text-sm text-slate-600 flex-1">{fav.description}</p>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <VerificationLabel status={fav.verificationStatus} />
                  <div className="flex items-center gap-3">
                    {typeof fav.latitude === 'number' && typeof fav.longitude === 'number' && (
                      <button
                        type="button"
                        onClick={() =>
                          onViewOnMap({
                            id: fav.placeKey,
                            name: fav.name,
                            address: fav.address,
                            category: fav.category,
                            latitude: fav.latitude!,
                            longitude: fav.longitude!,
                            mapsUrl: fav.mapsUrl,
                            verificationStatus: fav.verificationStatus,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5FFF] hover:underline"
                      >
                        <MapPin className="w-3 h-3" />
                        Map
                      </button>
                    )}
                    {fav.mapsUrl && (
                      <a
                        href={fav.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-500 hover:text-[#0B192C]"
                        aria-label="Open in Google Maps"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Plan Snapshots */}
      {mode === 'saved-places' && (
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[#0B192C]">
            Saved Itinerary Snapshots ({savedPlans.length})
          </h2>
          {savedPlans.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
              No saved itinerary snapshots yet. Open any trip and click Save Snapshot.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {savedPlans.map((plan) => (
                <div key={plan.id} className="bg-white border border-slate-200 rounded-xl p-5 flex justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-[#0B192C]">{plan.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {plan.origin} → {plan.destination} · Est.{' '}
                      {formatCurrency(plan.budgetSummary.totalEstimated, plan.budgetSummary.currency)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenTrip(plan.planData)}
                      className="mt-3 text-xs font-semibold text-[#0B5FFF] hover:underline"
                    >
                      View Plan
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePlan(plan.id)}
                    aria-label="Delete snapshot"
                    className="p-2 text-slate-400 hover:text-red-600 self-start rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function ProfileSettingsPage({
  mode,
  isAuthenticated,
  profile,
  preferences,
  onSaveProfile,
  onSavePreferences,
  onSignIn,
}: {
  mode: 'profile' | 'settings';
  isAuthenticated: boolean;
  profile: UserProfile | null;
  preferences: UserPreferences;
  onSaveProfile: (fullName: string) => Promise<void>;
  onSavePreferences: (prefs: UserPreferences) => Promise<void>;
  onSignIn: () => void;
}) {
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [prefs, setPrefs] = useState<UserPreferences>(preferences);
  const [health, setHealth] = useState<Record<string, boolean> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.fullName || '');
  }, [profile]);

  useEffect(() => {
    setPrefs(preferences);
  }, [preferences]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setHealth(d.services ?? null))
      .catch(() => setHealth(null));
  }, []);

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl bg-white border border-slate-200 rounded-xl p-8 space-y-4 animate-fade-in">
        <h1 className="font-display text-2xl font-bold text-[#0B192C]">
          {mode === 'profile' ? 'User Profile' : 'Settings'}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Sign in with Google to manage your traveler profile, default currency, preferred transport, and cloud-synced PostgreSQL records.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0B192C]">
          {mode === 'profile' ? 'Traveler Profile' : 'Application Settings'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Updates are saved securely to your PostgreSQL account.
        </p>
      </div>

      {mode === 'profile' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try {
              await onSaveProfile(fullName);
            } finally {
              setSaving(false);
            }
          }}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
            <p className="text-sm font-medium text-[#0B192C] bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-200">
              {profile?.email}
            </p>
          </div>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-600 mb-1">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B5FFF]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg"
          >
            <Save className="w-4 h-4" />
            Save Profile
          </button>
        </form>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSavePreferences(prefs);
          } finally {
            setSaving(false);
          }
        }}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#0B192C]">Travel Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pref-cur" className="block text-xs font-semibold text-slate-600 mb-1">
              Default Currency
            </label>
            <select
              id="pref-cur"
              value={prefs.defaultCurrency}
              onChange={(e) => setPrefs({ ...prefs, defaultCurrency: e.target.value as CurrencyCode })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-style" className="block text-xs font-semibold text-slate-600 mb-1">
              Travel Pace
            </label>
            <select
              id="pref-style"
              value={prefs.travelStyle}
              onChange={(e) => setPrefs({ ...prefs, travelStyle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            >
              <option>Relaxed</option>
              <option>Balanced</option>
              <option>Fast-paced</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-trans" className="block text-xs font-semibold text-slate-600 mb-1">
              Preferred Transport
            </label>
            <input
              id="pref-trans"
              type="text"
              value={prefs.preferredTransport}
              onChange={(e) => setPrefs({ ...prefs, preferredTransport: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="pref-acc" className="block text-xs font-semibold text-slate-600 mb-1">
              Accommodation Style
            </label>
            <input
              id="pref-acc"
              type="text"
              value={prefs.accommodationStyle}
              onChange={(e) => setPrefs({ ...prefs, accommodationStyle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132945] rounded-lg"
        >
          <Save className="w-4 h-4" />
          Save Preferences
        </button>
      </form>

      {mode === 'settings' && health && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0B192C]">Connected Services</h2>
          <dl className="divide-y divide-slate-100 text-sm">
            {[
              ['Gemini AI Service', health.geminiAi],
              ['Google Maps Platform', health.googleMapsClient],
              ['PostgreSQL (Cloud SQL)', health.postgresql],
              ['Firebase Authentication', health.firebaseAuth],
            ].map(([name, ok]) => (
              <div key={String(name)} className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600">{String(name)}</dt>
                <dd className={`text-xs font-semibold ${ok ? 'text-teal-700' : 'text-amber-700'}`}>
                  {ok ? 'Connected' : 'Demo Fallback'}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

export function ArchitecturePage() {
  return (
    <div className="space-y-8 animate-fade-in max-w-4xl">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0B192C]">
          System Architecture & API Overview
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Transparent documentation of the live AI Studio runtime alongside the separately deployable Python FastAPI + Google ADK + Google Maps MCP backend source included in <span className="font-mono text-xs">/backend</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="text-base font-semibold text-[#0B192C]">Live Preview & Cloud Runtime</h2>
          <ul className="text-sm text-slate-600 space-y-1.5 list-disc pl-5">
            <li>React + TypeScript + Vite + Tailwind CSS v4 frontend</li>
            <li>Node.js Express API server (<span className="font-mono text-xs">server.ts</span>)</li>
            <li>Cloud SQL PostgreSQL + Drizzle ORM (all 9 relational tables)</li>
            <li>Firebase Authentication (Google Sign-In + server ID token verification)</li>
            <li>Gemini Interactions API (<span className="font-mono text-xs">gemini-helium</span>) + Google Maps grounding</li>
            <li>Google Maps Platform React SDK (<span className="font-mono text-xs">@vis.gl/react-google-maps</span>)</li>
          </ul>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="text-base font-semibold text-[#0B192C]">Companion FastAPI Service (<span className="font-mono text-xs">/backend</span>)</h2>
          <ul className="text-sm text-slate-600 space-y-1.5 list-disc pl-5">
            <li>Python 3.11+ FastAPI REST backend with Pydantic v2 validation</li>
            <li>Modular <span className="font-mono text-xs">TravelPlanningAgent</span> for Google ADK orchestration</li>
            <li>Google Maps MCP client configuration (<span className="font-mono text-xs">mapstools.googleapis.com/mcp</span>)</li>
            <li>SQLAlchemy 2.x models + Alembic migration setup</li>
            <li>Deterministic Python budget calculation service</li>
            <li>Dockerfile + Pytest test suite for Cloud Run deployment</li>
          </ul>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#0B192C] mb-3">PostgreSQL Relational Schema (9 Tables)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono text-slate-700">
          {[
            'users',
            'user_preferences',
            'trips',
            'itinerary_days',
            'itinerary_places',
            'favorite_places',
            'chat_conversations',
            'chat_messages',
            'saved_travel_plans',
          ].map((tbl) => (
            <div key={tbl} className="bg-[#F7F9FC] border border-slate-200 rounded-lg px-3 py-2">
              {tbl}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#0B192C] mb-3">REST API Endpoints</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-semibold">Method</th>
                <th className="py-2 pr-4 font-semibold">Endpoint</th>
                <th className="py-2 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
              {[
                ['GET', '/api/health', 'Service connectivity overview'],
                ['GET', '/api/v1/auth/me', 'Verify session & sync PostgreSQL user'],
                ['GET/PUT', '/api/v1/users/profile', 'Read/update user profile'],
                ['GET/PUT', '/api/v1/users/preferences', 'Read/update travel preferences'],
                ['CRUD', '/api/v1/trips', 'Manage trips & day-wise itineraries'],
                ['POST', '/api/v1/budget/calculate', 'Exact arithmetic budget calculator'],
                ['POST', '/api/v1/ai/chat', 'Gemini + Google Maps grounded chat'],
                ['POST', '/api/v1/ai/generate-itinerary', 'Structured JSON itinerary builder'],
                ['POST', '/api/v1/ai/refine-itinerary', 'Safe itinerary revision preview'],
                ['CRUD', '/api/v1/favorites', 'Persist favorite destinations'],
                ['CRUD', '/api/v1/saved-plans', 'Save & manage plan snapshots'],
              ].map(([m, p, d]) => (
                <tr key={p}>
                  <td className="py-2.5 pr-4 text-[#0B5FFF] font-semibold">{m}</td>
                  <td className="py-2.5 pr-4">{p}</td>
                  <td className="py-2.5 font-sans text-slate-600">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

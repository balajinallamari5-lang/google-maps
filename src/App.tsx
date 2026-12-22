import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bookmark,
  Briefcase,
  Compass,
  Heart,
  Home,
  LayoutDashboard,
  Layers,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  PlusCircle,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import { DEMO_TRIPS } from './data/demoData.ts';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import type {
  AppPage,
  ChatConversation,
  FavoritePlace,
  SavedTravelPlan,
  TripRecord,
  UserPreferences,
  UserProfile,
} from './types/travel.ts';
import { LandingPage } from './components/pages/LandingPage.tsx';
import { DashboardPage } from './components/pages/DashboardPage.tsx';
import { PlanTripPage } from './components/pages/PlanTripPage.tsx';
import { AssistantPage } from './components/pages/AssistantPage.tsx';
import { ExplorePage } from './components/pages/ExplorePage.tsx';
import { InteractiveMapPage } from './components/pages/InteractiveMapPage.tsx';
import { MyTripsPage, TripDetailsPage } from './components/pages/TripsPages.tsx';
import {
  ArchitecturePage,
  FavoritesAndSavedPage,
  ProfileSettingsPage,
} from './components/pages/LibraryPages.tsx';
import { AuthPage } from './components/pages/AuthPages.tsx';
import { NotFoundPage } from './components/pages/NotFoundPage.tsx';
import { ToastContainer, type ToastItem } from './components/ui/Toast.tsx';
import type { MapMarkerItem } from './components/maps/GoogleMapsView.tsx';

const DEFAULT_PREFS: UserPreferences = {
  defaultCurrency: 'INR',
  travelStyle: 'Balanced',
  preferredTransport: 'Road Trip (Car)',
  accommodationStyle: 'Mid-range Hotel',
  interests: ['Historical', 'Nature'],
};

const SIDEBAR_NAV: Array<{ id: AppPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'landing', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'plan-trip', label: 'Plan a Trip', icon: PlusCircle },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquare },
  { id: 'explore', label: 'Explore Places', icon: Compass },
  { id: 'map', label: 'Interactive Map', icon: MapIcon },
  { id: 'my-trips', label: 'My Trips', icon: Briefcase },
  { id: 'saved-places', label: 'Saved Places', icon: Bookmark },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'architecture', label: 'Architecture & API', icon: Layers },
];

export default function App() {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [page, setPage] = useState<AppPage>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Auth State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);
  const [authError, setAuthError] = useState<string | null>(null);

  // Data State (PostgreSQL when authenticated, transparent Demo state otherwise)
  const [trips, setTrips] = useState<TripRecord[]>(DEMO_TRIPS);
  const [favorites, setFavorites] = useState<FavoritePlace[]>([]);
  const [savedPlans, setSavedPlans] = useState<SavedTravelPlan[]>([]);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);

  // Cross-page navigation context
  const [selectedTrip, setSelectedTrip] = useState<TripRecord | null>(null);
  const [plannerSeed, setPlannerSeed] = useState<{
    origin?: string;
    destination?: string;
    durationDays?: number;
    budget?: number;
  } | null>(null);
  const [mapRoute, setMapRoute] = useState<{ origin: string; destination: string } | null>(null);
  const [focusedMarker, setFocusedMarker] = useState<MapMarkerItem | null>(null);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Listen for Case A Google Maps quota exhaustion events
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const loadCloudData = useCallback(async () => {
    try {
      const [meRes, tripsRes, favsRes, plansRes, convsRes] = await Promise.all([
        authFetch('/api/v1/auth/me'),
        authFetch('/api/v1/trips'),
        authFetch('/api/v1/favorites'),
        authFetch('/api/v1/saved-plans'),
        authFetch('/api/v1/ai/conversations'),
      ]);

      if (meRes.ok) {
        const me = await meRes.json();
        setProfile(me.user);
        if (me.preferences) setPreferences(me.preferences);
      }
      if (tripsRes.ok) {
        const t = await tripsRes.json();
        setTrips(t.trips ?? []);
      }
      if (favsRes.ok) {
        const f = await favsRes.json();
        setFavorites(f.favorites ?? []);
      }
      if (plansRes.ok) {
        const p = await plansRes.json();
        setSavedPlans(p.plans ?? []);
      }
      if (convsRes.ok) {
        const c = await convsRes.json();
        setConversations(c.conversations ?? []);
      }
    } catch (error) {
      console.error('Failed loading cloud records:', error);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        void loadCloudData();
      } else {
        setProfile(null);
        setPreferences(DEFAULT_PREFS);
        setTrips(DEMO_TRIPS);
        setFavorites([]);
        setSavedPlans([]);
        setConversations([]);
      }
    });
    return () => unsub();
  }, [loadCloudData]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
      notify('Signed in! Your data now syncs with Cloud SQL PostgreSQL.', 'success');
      if (page === 'login' || page === 'register' || page === 'forgot-password') {
        setPage('dashboard');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.';
      setAuthError(msg);
      notify('Sign-in failed. You can continue exploring in Demo Mode.', 'error');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    notify('Signed out. Viewing Demo Mode workspace.', 'info');
    setPage('landing');
  };

  const navigate = (target: AppPage) => {
    setPage(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleSaveTrip = async (trip: TripRecord) => {
    if (firebaseUser) {
      const res = await authFetch('/api/v1/trips', {
        method: 'POST',
        body: JSON.stringify(trip),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not save trip to PostgreSQL.', 'error');
        return;
      }
      setTrips((prev) => [data.trip, ...prev]);
      setSelectedTrip(data.trip);
      setPage('trip-details');
      notify('Trip saved to Cloud SQL PostgreSQL.', 'success');
    } else {
      const localTrip: TripRecord = { ...trip, id: `demo-${Date.now()}`, isDemo: true };
      setTrips((prev) => [localTrip, ...prev]);
      setSelectedTrip(localTrip);
      setPage('trip-details');
      notify('Saved in Demo Mode. Sign in with Google to persist in PostgreSQL.', 'info');
    }
  };

  const handleUpdateTrip = async (trip: TripRecord) => {
    if (firebaseUser && !trip.id.startsWith('demo-')) {
      const res = await authFetch(`/api/v1/trips/${trip.id}`, {
        method: 'PUT',
        body: JSON.stringify(trip),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Failed to update trip.', 'error');
        return;
      }
      setTrips((prev) => prev.map((t) => (t.id === trip.id ? data.trip : t)));
      setSelectedTrip(data.trip);
      notify('Trip updated in PostgreSQL.', 'success');
    } else {
      setTrips((prev) => prev.map((t) => (t.id === trip.id ? trip : t)));
      setSelectedTrip(trip);
      notify('Updated in local Demo Mode.', 'info');
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    if (firebaseUser && !tripId.startsWith('demo-')) {
      const res = await authFetch(`/api/v1/trips/${tripId}`, { method: 'DELETE' });
      if (!res.ok) {
        notify('Failed to delete trip.', 'error');
        return;
      }
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      notify('Trip deleted from PostgreSQL.', 'success');
    } else {
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      notify('Removed sample trip.', 'info');
    }
  };

  const handleToggleFavorite = async (place: Omit<FavoritePlace, 'id'>) => {
    const existing = favorites.find((f) => f.placeKey === place.placeKey);
    if (existing) {
      if (firebaseUser) {
        const res = await authFetch(`/api/v1/favorites/${existing.id}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Failed to remove favorite.', 'error');
          return;
        }
      }
      setFavorites((prev) => prev.filter((f) => f.placeKey !== place.placeKey));
      notify(`Removed ${place.name} from favorites.`, 'info');
    } else {
      if (firebaseUser) {
        const res = await authFetch('/api/v1/favorites', {
          method: 'POST',
          body: JSON.stringify(place),
        });
        const data = await res.json();
        if (!res.ok) {
          notify(data.error || 'Could not save favorite.', 'error');
          return;
        }
        setFavorites((prev) => [data.favorite, ...prev]);
        notify(`Saved ${place.name} to favorites.`, 'success');
      } else {
        setFavorites((prev) => [{ ...place, id: `local-fav-${Date.now()}` }, ...prev]);
        notify(`Bookmarked ${place.name} in Demo Mode.`, 'info');
      }
    }
  };

  const handleSaveSnapshot = async (trip: TripRecord) => {
    if (!firebaseUser) {
      setSavedPlans((prev) => [
        {
          id: `local-plan-${Date.now()}`,
          title: trip.title,
          origin: trip.origin,
          destination: trip.destination,
          planData: trip,
          budgetSummary: trip.budgetBreakdown,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      notify('Snapshot saved in Demo Mode.', 'info');
      return;
    }
    const res = await authFetch('/api/v1/saved-plans', {
      method: 'POST',
      body: JSON.stringify({
        tripId: trip.id.startsWith('demo-') ? null : trip.id,
        title: trip.title,
        origin: trip.origin,
        destination: trip.destination,
        planData: trip,
        budgetSummary: trip.budgetBreakdown,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not save snapshot.', 'error');
      return;
    }
    setSavedPlans((prev) => [data.plan, ...prev]);
    notify('Saved travel plan snapshot to PostgreSQL.', 'success');
  };

  const handleDeleteSnapshot = async (id: string) => {
    if (firebaseUser && !id.startsWith('local-plan-')) {
      const res = await authFetch(`/api/v1/saved-plans/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        notify('Could not delete snapshot.', 'error');
        return;
      }
    }
    setSavedPlans((prev) => prev.filter((p) => p.id !== id));
    notify('Snapshot removed.', 'info');
  };

  const handleSaveProfile = async (fullName: string) => {
    const res = await authFetch('/api/v1/users/profile', {
      method: 'PUT',
      body: JSON.stringify({ fullName }),
    });
    const data = await res.json();
    if (res.ok) {
      setProfile(data.profile);
      notify('Profile updated.', 'success');
    } else {
      notify(data.error || 'Update failed.', 'error');
    }
  };

  const handleSavePreferences = async (next: UserPreferences) => {
    const res = await authFetch('/api/v1/users/preferences', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
    if (res.ok) {
      setPreferences(next);
      notify('Preferences saved.', 'success');
    } else {
      notify('Could not save preferences.', 'error');
    }
  };

  const quotaBanner = quotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  const isAuthPage = page === 'login' || page === 'register' || page === 'forgot-password';
  const userName = profile?.fullName || firebaseUser?.displayName || 'Traveler';

  const content = (
    <div className="min-h-screen bg-[#F7F9FC] text-[#0B192C] flex flex-col">
      {quotaBanner}

      {page === 'landing' ? (
        <LandingPage
          onNavigate={navigate}
          onQuickPlan={(seed) => {
            setPlannerSeed(seed);
            navigate('plan-trip');
          }}
          isAuthenticated={Boolean(firebaseUser)}
          onSignIn={() => void handleSignIn()}
        />
      ) : isAuthPage ? (
        <AuthPage
          mode={page}
          onGoogleSignIn={handleSignIn}
          onContinueDemo={() => navigate('dashboard')}
          onNavigate={navigate}
          error={authError}
        />
      ) : (
        <div className="flex-1 flex min-h-screen">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex w-60 flex-col bg-[#0B192C] text-slate-200 shrink-0 sticky top-0 h-screen">
            <div className="h-16 px-5 flex items-center border-b border-white/10">
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="font-display text-base font-bold text-white tracking-tight whitespace-nowrap"
              >
                Google Maps AI
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
              {SIDEBAR_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  page === item.id || (page === 'trip-details' && item.id === 'my-trips');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0B5FFF] text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-white/10 space-y-2">
              {firebaseUser ? (
                <>
                  <p className="text-xs font-medium text-white truncate">{userName}</p>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-lg"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs text-amber-300 font-medium">Demo Mode Active</p>
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    className="w-full py-2 text-xs font-semibold text-[#0B192C] bg-white hover:bg-slate-100 rounded-lg"
                  >
                    Sign In with Google
                  </button>
                </>
              )}
            </div>
          </aside>

          {/* Main Workspace Area */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Compact Workspace Top Bar */}
            <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  aria-label="Toggle navigation menu"
                  className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
                <span className="text-sm font-medium text-slate-500 truncate">
                  Google Maps AI /{' '}
                  <span className="text-[#0B192C] font-semibold capitalize">
                    {page.replace('-', ' ')}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <span className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap">
                  {firebaseUser ? 'Cloud SQL Synced' : 'Demo Mode'}
                </span>
                <button
                  type="button"
                  onClick={() => (firebaseUser ? navigate('profile') : navigate('login'))}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#0B192C] bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
                >
                  {firebaseUser ? userName : 'Sign In'}
                </button>
              </div>
            </header>

            {/* Mobile Drawer */}
            {mobileMenuOpen && (
              <div className="lg:hidden fixed inset-0 z-40 flex">
                <div className="w-64 bg-[#0B192C] text-white p-4 flex flex-col shadow-xl">
                  <div className="flex items-center justify-between pb-4 border-b border-white/10">
                    <span className="font-display font-bold">Google Maps AI</span>
                    <button type="button" onClick={() => setMobileMenuOpen(false)}>
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <nav className="mt-3 space-y-1 overflow-y-auto flex-1">
                    {SIDEBAR_NAV.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.id)}
                          className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg ${
                            page === item.id ? 'bg-[#0B5FFF] text-white' : 'text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          {item.label}
                        </button>
                      );
                    })}
                  </nav>
                </div>
                <button
                  type="button"
                  aria-label="Close menu"
                  className="flex-1 bg-black/40"
                  onClick={() => setMobileMenuOpen(false)}
                />
              </div>
            )}

            {/* Page Content Viewport */}
            <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
              {page === 'dashboard' && (
                <DashboardPage
                  userName={userName}
                  isAuthenticated={Boolean(firebaseUser)}
                  trips={trips}
                  favorites={favorites}
                  conversations={conversations}
                  onNavigate={navigate}
                  onSelectTrip={(t) => {
                    setSelectedTrip(t);
                    navigate('trip-details');
                  }}
                  onSignIn={() => void handleSignIn()}
                />
              )}

              {page === 'plan-trip' && (
                <PlanTripPage
                  initialSeed={plannerSeed}
                  onSaveTrip={handleSaveTrip}
                  onOpenOnMap={(origin, destination) => {
                    setMapRoute({ origin, destination });
                    setFocusedMarker(null);
                    navigate('map');
                  }}
                  onNotify={notify}
                  isAuthenticated={Boolean(firebaseUser)}
                />
              )}

              {page === 'assistant' && (
                <AssistantPage
                  isAuthenticated={Boolean(firebaseUser)}
                  conversations={conversations}
                  onRefreshConversations={() => void loadCloudData()}
                  onStartPlannerWith={(seed) => {
                    setPlannerSeed(seed);
                    navigate('plan-trip');
                  }}
                />
              )}

              {page === 'explore' && (
                <ExplorePage
                  favorites={favorites}
                  onToggleFavorite={(p) => void handleToggleFavorite(p)}
                  onViewOnMap={(marker) => {
                    setFocusedMarker(marker);
                    setMapRoute(null);
                    navigate('map');
                  }}
                  onQuickPlanTo={(destination) => {
                    setPlannerSeed({ origin: 'Nellore', destination, durationDays: 3, budget: 10000 });
                    navigate('plan-trip');
                  }}
                />
              )}

              {page === 'map' && (
                <InteractiveMapPage
                  initialRoute={mapRoute}
                  focusedMarker={focusedMarker}
                  onToggleFavorite={(p) => void handleToggleFavorite(p)}
                />
              )}

              {page === 'my-trips' && (
                <MyTripsPage
                  trips={trips}
                  onSelectTrip={(t) => {
                    setSelectedTrip(t);
                    navigate('trip-details');
                  }}
                  onCreateNew={() => navigate('plan-trip')}
                  onDeleteTrip={handleDeleteTrip}
                  onOpenOnMap={(origin, destination) => {
                    setMapRoute({ origin, destination });
                    setFocusedMarker(null);
                    navigate('map');
                  }}
                />
              )}

              {page === 'trip-details' && selectedTrip && (
                <TripDetailsPage
                  trip={selectedTrip}
                  onBack={() => navigate('my-trips')}
                  onUpdateTrip={handleUpdateTrip}
                  onDeleteTrip={handleDeleteTrip}
                  onSaveSnapshot={handleSaveSnapshot}
                  onOpenOnMap={(origin, destination) => {
                    setMapRoute({ origin, destination });
                    setFocusedMarker(null);
                    navigate('map');
                  }}
                  onNotify={notify}
                />
              )}

              {(page === 'saved-places' || page === 'favorites') && (
                <FavoritesAndSavedPage
                  mode={page}
                  favorites={favorites}
                  savedPlans={savedPlans}
                  onRemoveFavorite={(id) => {
                    const fav = favorites.find((f) => f.id === id);
                    if (fav) void handleToggleFavorite(fav);
                  }}
                  onDeletePlan={(id) => void handleDeleteSnapshot(id)}
                  onViewOnMap={(m) => {
                    setFocusedMarker(m);
                    setMapRoute(null);
                    navigate('map');
                  }}
                  onOpenTrip={(t) => {
                    setSelectedTrip(t);
                    navigate('trip-details');
                  }}
                />
              )}

              {(page === 'profile' || page === 'settings') && (
                <ProfileSettingsPage
                  mode={page}
                  isAuthenticated={Boolean(firebaseUser)}
                  profile={profile}
                  preferences={preferences}
                  onSaveProfile={handleSaveProfile}
                  onSavePreferences={handleSavePreferences}
                  onSignIn={() => void handleSignIn()}
                />
              )}

              {page === 'architecture' && <ArchitecturePage />}

              {page === 'not-found' && <NotFoundPage onNavigate={navigate} />}
            </main>
          </div>
        </div>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );

  return mapsApiKey ? (
    <APIProvider apiKey={mapsApiKey} libraries={['places', 'routes', 'marker']}>
      {content}
    </APIProvider>
  ) : (
    content
  );
}

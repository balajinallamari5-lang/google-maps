import React, { useEffect, useState } from 'react';
import { Loader2, Navigation, Search, X } from 'lucide-react';
import { DEMO_DESTINATIONS } from '../../data/demoData.ts';
import type { FavoritePlace, RouteSummary } from '../../types/travel.ts';
import {
  GoogleMapsView,
  type MapMarkerItem,
  PlacesAutocompleteInput,
  usePlacesTextSearch,
} from '../maps/GoogleMapsView.tsx';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

interface InteractiveMapPageProps {
  initialRoute?: { origin: string; destination: string } | null;
  focusedMarker?: MapMarkerItem | null;
  onToggleFavorite: (place: Omit<FavoritePlace, 'id'>) => void;
}

export function InteractiveMapPage({
  initialRoute,
  focusedMarker,
  onToggleFavorite,
}: InteractiveMapPageProps) {
  const [originInput, setOriginInput] = useState(initialRoute?.origin || 'Nellore');
  const [destInput, setDestInput] = useState(initialRoute?.destination || 'Bengaluru');
  const [activeOrigin, setActiveOrigin] = useState(initialRoute?.origin || '');
  const [activeDest, setActiveDest] = useState(initialRoute?.destination || '');
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [placeQuery, setPlaceQuery] = useState('');
  const { searchPlaces, loading: searching } = usePlacesTextSearch();

  const defaultMarkers: MapMarkerItem[] = DEMO_DESTINATIONS.map((d) => ({
    id: d.id,
    name: d.name,
    address: d.address,
    category: d.category,
    latitude: d.latitude,
    longitude: d.longitude,
    verificationStatus: d.verificationStatus,
  }));

  const [markers, setMarkers] = useState<MapMarkerItem[]>(
    focusedMarker ? [focusedMarker, ...defaultMarkers.filter((m) => m.id !== focusedMarker.id)] : defaultMarkers,
  );
  const [selectedId, setSelectedId] = useState<string | null>(focusedMarker?.id ?? null);

  useEffect(() => {
    if (initialRoute) {
      setOriginInput(initialRoute.origin);
      setDestInput(initialRoute.destination);
      setActiveOrigin(initialRoute.origin);
      setActiveDest(initialRoute.destination);
    }
  }, [initialRoute]);

  useEffect(() => {
    if (focusedMarker) {
      setMarkers((prev) =>
        prev.some((m) => m.id === focusedMarker.id) ? prev : [focusedMarker, ...prev],
      );
      setSelectedId(focusedMarker.id);
      setActiveOrigin('');
      setActiveDest('');
    }
  }, [focusedMarker]);

  const handleCalculateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    setRouteError(null);
    setActiveOrigin(originInput.trim());
    setActiveDest(destInput.trim());
  };

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeQuery.trim()) return;
    const found = await searchPlaces(placeQuery);
    if (found.length > 0) {
      setMarkers(found);
      setSelectedId(found[0].id);
      setActiveOrigin('');
      setActiveDest('');
      setRouteSummary(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B192C]">
          Interactive Map
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Calculate live road trip routes via Google Maps Routes API, inspect verified place markers, and search attractions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handleCalculateRoute}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0B192C]">Route Planner</h2>
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                {(['DRIVING', 'WALKING'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTravelMode(mode)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                      travelMode === mode ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {mode === 'DRIVING' ? 'Drive' : 'Walk'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="map-origin" className="block text-xs font-medium text-slate-600 mb-1">
                Origin
              </label>
              <PlacesAutocompleteInput
                id="map-origin"
                value={originInput}
                onChange={setOriginInput}
                placeholder="Start city or address"
              />
            </div>

            <div>
              <label htmlFor="map-dest" className="block text-xs font-medium text-slate-600 mb-1">
                Destination
              </label>
              <PlacesAutocompleteInput
                id="map-dest"
                value={destInput}
                onChange={setDestInput}
                placeholder="Destination city or address"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg transition-colors whitespace-nowrap"
              >
                <Navigation className="w-4 h-4" />
                Compute Route
              </button>
              {(activeOrigin || activeDest) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveOrigin('');
                    setActiveDest('');
                    setRouteSummary(null);
                    setRouteError(null);
                  }}
                  aria-label="Clear route"
                  className="p-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {routeError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
                {routeError}
              </p>
            )}

            {routeSummary && (
              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <VerificationLabel status={routeSummary.verificationStatus} />
                <p className="text-sm font-semibold text-[#0B192C]">
                  {routeSummary.origin} → {routeSummary.destination}
                </p>
                <div className="flex items-center gap-4 text-sm font-mono tabular-nums text-slate-700">
                  <span>{routeSummary.distanceKm} km</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {Math.floor((routeSummary.durationMinutes ?? 0) / 60)}h{' '}
                    {(routeSummary.durationMinutes ?? 0) % 60}m
                  </span>
                </div>
              </div>
            )}
          </form>

          {/* Search Live Places */}
          <form onSubmit={handlePlaceSearch} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0B192C]">Search Attractions on Map</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
                placeholder="e.g. Museums in Bengaluru"
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B5FFF]"
              />
              <button
                type="submit"
                disabled={searching}
                className="px-3.5 py-2 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132945] rounded-lg"
              >
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </button>
            </div>
            <div className="max-h-[240px] overflow-y-auto divide-y divide-slate-100 pt-1">
              {markers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(m.id);
                    setActiveOrigin('');
                    setActiveDest('');
                  }}
                  className={`w-full text-left py-2.5 px-2 rounded-lg transition-colors ${
                    selectedId === m.id ? 'bg-[#0B5FFF]/10' : 'hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#0B192C] truncate">{m.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {m.category} · {m.verificationStatus === 'verified_google_maps' ? 'Verified' : 'Demo sample'}
                  </p>
                </button>
              ))}
            </div>
          </form>
        </div>

        {/* Live Google Map */}
        <div className="lg:col-span-8">
          <GoogleMapsView
            markers={markers}
            routeOrigin={activeOrigin}
            routeDestination={activeDest}
            travelMode={travelMode}
            selectedMarkerId={selectedId}
            onSelectMarker={setSelectedId}
            onRouteSummary={setRouteSummary}
            onRouteError={setRouteError}
            onFavoriteMarker={(item) =>
              onToggleFavorite({
                placeKey: item.id,
                name: item.name,
                address: item.address || '',
                category: item.category || 'Place',
                description: item.description || 'Saved from Interactive Map.',
                latitude: item.latitude,
                longitude: item.longitude,
                mapsUrl: item.mapsUrl,
                verificationStatus: item.verificationStatus ?? 'demo_sample',
              })
            }
            heightClass="h-[640px]"
          />
        </div>
      </div>
    </div>
  );
}

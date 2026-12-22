import React, { useState } from 'react';
import { ExternalLink, Heart, Loader2, MapPin, Search } from 'lucide-react';
import { DEMO_DESTINATIONS } from '../../data/demoData.ts';
import { formatCurrency } from '../../lib/budget.ts';
import type { FavoritePlace } from '../../types/travel.ts';
import { type MapMarkerItem, usePlacesTextSearch } from '../maps/GoogleMapsView.tsx';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

interface ExplorePageProps {
  favorites: FavoritePlace[];
  onToggleFavorite: (place: Omit<FavoritePlace, 'id'>) => void;
  onViewOnMap: (marker: MapMarkerItem) => void;
  onQuickPlanTo: (destination: string) => void;
}

const CATEGORIES = ['All', 'Nature', 'Historical', 'Adventure', 'Family', 'Restaurants', 'Coastal'] as const;

export function ExplorePage({
  favorites,
  onToggleFavorite,
  onViewOnMap,
  onQuickPlanTo,
}: ExplorePageProps) {
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [liveResults, setLiveResults] = useState<MapMarkerItem[] | null>(null);
  const { searchPlaces, loading, error, ready } = usePlacesTextSearch();

  const favoriteKeys = new Set(favorites.map((f) => f.placeKey));

  const filteredDemo = DEMO_DESTINATIONS.filter((d) => {
    const matchCat = category === 'All' || d.category === category;
    const matchQ =
      !query.trim() ||
      d.name.toLowerCase().includes(query.toLowerCase()) ||
      d.region.toLowerCase().includes(query.toLowerCase()) ||
      d.description.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  const handleLiveSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setLiveResults(null);
      return;
    }
    const results = await searchPlaces(query);
    setLiveResults(results);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B192C]">
          Explore Places
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Search live destinations via Google Maps Places API (New) or browse curated South India demo samples.
        </p>

        <form onSubmit={handleLiveSearch} className="mt-5 flex flex-col sm:flex-row gap-3 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search Google Maps, e.g. "Historical forts in Bengaluru"'
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !ready}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search Live Places
          </button>
          {liveResults !== null && (
            <button
              type="button"
              onClick={() => {
                setLiveResults(null);
                setQuery('');
              }}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              Show Samples
            </button>
          )}
        </form>

        {error && (
          <p className="mt-3 text-sm text-red-600">{error}</p>
        )}
      </div>

      {/* Category Filter Tabs (interactive buttons) */}
      {liveResults === null && (
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                category === c
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {/* Results Grid */}
      {liveResults !== null ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0B192C]">
              Live Google Maps Results ({liveResults.length})
            </h2>
            <VerificationLabel status="verified_google_maps" />
          </div>
          {liveResults.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
              No places matched your search query. Try broadening the city or attraction type.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {liveResults.map((p) => {
                const key = p.id;
                const saved = favoriteKeys.has(key);
                return (
                  <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500">{p.category || 'Place'}</p>
                        <h3 className="mt-1 text-base font-semibold text-[#0B192C]">{p.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleFavorite({
                            placeKey: key,
                            name: p.name,
                            address: p.address || '',
                            category: p.category || 'Place',
                            description: 'Saved from live Google Maps Places API search.',
                            latitude: p.latitude,
                            longitude: p.longitude,
                            googlePlaceId: p.id,
                            mapsUrl: p.mapsUrl,
                            verificationStatus: 'verified_google_maps',
                          })
                        }
                        aria-label={saved ? 'Remove from favorites' : 'Add to favorites'}
                        className={`p-2 rounded-lg border transition-colors ${
                          saved
                            ? 'bg-red-50 border-red-200 text-red-600'
                            : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-red-600'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed flex-1">{p.address}</p>
                    <p className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
                      {p.latitude.toFixed(4)}, {p.longitude.toFixed(4)}
                    </p>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onViewOnMap(p)}
                        className="text-xs font-semibold text-[#0B5FFF] hover:underline"
                      >
                        Show on Map
                      </button>
                      {p.mapsUrl && (
                        <a
                          href={p.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0B192C]"
                        >
                          Google Maps
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDemo.map((d) => {
            const saved = favoriteKeys.has(d.id);
            return (
              <div
                key={d.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-gradient-to-br from-slate-200 to-slate-100 overflow-hidden relative">
                  {d.imageUrl ? (
                    <img
                      src={d.imageUrl}
                      alt={d.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <MapPin className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        {d.category} · {d.region}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-[#0B192C]">{d.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleFavorite({
                          placeKey: d.id,
                          name: d.name,
                          address: d.address,
                          category: d.category,
                          description: d.description,
                          imageUrl: d.imageUrl,
                          latitude: d.latitude,
                          longitude: d.longitude,
                          verificationStatus: 'demo_sample',
                        })
                      }
                      aria-label={saved ? 'Remove from favorites' : 'Save to favorites'}
                      className={`p-2 rounded-lg border shrink-0 transition-colors ${
                        saved
                          ? 'bg-red-50 border-red-200 text-red-600'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-red-600'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-slate-600 flex-1">{d.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <VerificationLabel status={d.verificationStatus} />
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {d.estimatedEntryCost === 0 ? 'Free' : formatCurrency(d.estimatedEntryCost, 'INR')}
                    </span>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onViewOnMap({
                          id: d.id,
                          name: d.name,
                          address: d.address,
                          category: d.category,
                          latitude: d.latitude,
                          longitude: d.longitude,
                          verificationStatus: d.verificationStatus,
                        })
                      }
                      className="text-xs font-semibold text-[#0B5FFF] hover:underline"
                    >
                      View on Map
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickPlanTo(d.region.split(',')[0])}
                      className="text-xs font-medium text-slate-700 hover:text-[#0B192C]"
                    >
                      Plan Trip Here
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

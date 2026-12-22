import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Heart, MapPin, Navigation, Route } from 'lucide-react';
import type { RouteSummary, VerificationStatus } from '../../types/travel.ts';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

export interface MapMarkerItem {
  id: string;
  name: string;
  address?: string;
  category?: string;
  description?: string;
  latitude: number;
  longitude: number;
  mapsUrl?: string | null;
  verificationStatus?: VerificationStatus;
}

interface RouteLayerProps {
  origin: string;
  destination: string;
  travelMode: 'DRIVING' | 'WALKING';
  onRouteSummary?: (summary: RouteSummary | null) => void;
  onError?: (err: string | null) => void;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function triggerQuotaBannerIfExhausted(err: unknown) {
  const msg = String(err ?? '');
  if (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('Quota')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

/**
 * Modern Google Maps Routes API layer using useMapsLibrary('routes').
 * Replaces legacy DirectionsService / DirectionsRenderer.
 */
function RouteLayer({ origin, destination, travelMode, onRouteSummary, onError }: RouteLayerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const onSummaryRef = useRef(onRouteSummary);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onSummaryRef.current = onRouteSummary;
    onErrorRef.current = onError;
  });

  const originKey = origin.trim();
  const destinationKey = destination.trim();

  useEffect(() => {
    if (!originKey || !destinationKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onSummaryRef.current?.(null);
      onErrorRef.current?.(null);
      return;
    }

    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      activePromise = routesLib.Route.computeRoutes({
        origin: originKey,
        destination: destinationKey,
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onErrorRef.current?.(null);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onSummaryRef.current?.(null);
          onErrorRef.current?.('No route found between those locations.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((poly: google.maps.Polyline) => {
          poly.setOptions({
            strokeColor: '#0B5FFF',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          poly.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        onSummaryRef.current?.({
          origin: originKey,
          destination: destinationKey,
          distanceKm: Math.round(((primaryRoute.distanceMeters ?? 0) / 1000) * 10) / 10,
          durationMinutes: Math.round((primaryRoute.durationMillis ?? 0) / 60000),
          travelMode,
          verificationStatus: 'verified_google_maps',
          notes: 'Calculated live via Google Maps Platform Routes API.',
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        triggerQuotaBannerIfExhausted(err);
        console.error('Route calculation error:', err);
        onSummaryRef.current?.(null);
        onErrorRef.current?.('Unable to compute this live route right now. Check the location names and try again.');
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function MapViewportFit({ markers, selectedId }: { markers: MapMarkerItem[]; selectedId?: string | null }) {
  const map = useMap();
  const markersKey = markers.map((m) => `${m.id}:${m.latitude.toFixed(4)},${m.longitude.toFixed(4)}`).join('|');

  useEffect(() => {
    if (!map) return;
    if (selectedId) {
      const target = markers.find((m) => m.id === selectedId);
      if (target) {
        map.panTo({ lat: target.latitude, lng: target.longitude });
        if ((map.getZoom() ?? 0) < 11) map.setZoom(11);
        return;
      }
    }
    if (markers.length === 1) {
      map.panTo({ lat: markers[0].latitude, lng: markers[0].longitude });
      map.setZoom(11);
    } else if (markers.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      markers.forEach((m) => bounds.extend({ lat: m.latitude, lng: m.longitude }));
      map.fitBounds(bounds, 56);
    }
  }, [map, markersKey, selectedId]);

  return null;
}

function InteractivePin({
  item,
  isSelected,
  onSelect,
  onFavorite,
}: {
  item: MapMarkerItem;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onFavorite?: (item: MapMarkerItem) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isVerified = item.verificationStatus === 'verified_google_maps';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: item.latitude, lng: item.longitude }}
        title={item.name}
        onClick={() => onSelect(item.id)}
      >
        <Pin
          background={isSelected ? '#0B192C' : isVerified ? '#0D9488' : '#0B5FFF'}
          borderColor={isSelected ? '#0B5FFF' : '#FFFFFF'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={280}
          onCloseClick={() => onSelect(null)}
        >
          <div className="p-1 text-[#0B192C] font-sans">
            <h4 className="text-sm font-semibold leading-snug">{item.name}</h4>
            {item.category && (
              <p className="text-xs text-slate-500 mt-0.5">{item.category}</p>
            )}
            {item.address && (
              <p className="text-xs text-slate-600 mt-1.5">{item.address}</p>
            )}
            <div className="mt-2">
              <VerificationLabel status={item.verificationStatus} />
            </div>
            <div className="mt-3 flex items-center gap-2 pt-2 border-t border-slate-100">
              {item.mapsUrl && (
                <a
                  href={item.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0B5FFF] hover:underline"
                >
                  Open in Maps
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {onFavorite && (
                <button
                  type="button"
                  onClick={() => onFavorite(item)}
                  className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-[#0B5FFF]"
                >
                  <Heart className="w-3 h-3" />
                  Save
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export interface GoogleMapsViewProps {
  markers?: MapMarkerItem[];
  routeOrigin?: string;
  routeDestination?: string;
  travelMode?: 'DRIVING' | 'WALKING';
  selectedMarkerId?: string | null;
  onSelectMarker?: (id: string | null) => void;
  onRouteSummary?: (summary: RouteSummary | null) => void;
  onRouteError?: (err: string | null) => void;
  onFavoriteMarker?: (item: MapMarkerItem) => void;
  heightClass?: string;
  fitMarkersWhenNoRoute?: boolean;
}

export function GoogleMapsView({
  markers = [],
  routeOrigin = '',
  routeDestination = '',
  travelMode = 'DRIVING',
  selectedMarkerId = null,
  onSelectMarker,
  onRouteSummary,
  onRouteError,
  onFavoriteMarker,
  heightClass = 'h-[520px]',
  fitMarkersWhenNoRoute = true,
}: GoogleMapsViewProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const activeSelected = onSelectMarker ? selectedMarkerId : internalSelected;
  const handleSelect = onSelectMarker ?? setInternalSelected;
  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  if (!hasApiKey) {
    return (
      <div
        className={`${heightClass} w-full rounded-xl border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-8 text-center`}
      >
        <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-600 mb-3">
          <MapPin className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-[#0B192C]">Google Maps API Key Required</h3>
        <p className="text-sm text-slate-600 mt-1.5 max-w-md">
          Enable Google Maps Platform to render live maps, interactive markers, place search, and road trip routes.
        </p>
      </div>
    );
  }

  return (
    <div className={`${heightClass} w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={{ lat: 12.9716, lng: 77.5946 }}
        defaultZoom={7}
        gestureHandling="greedy"
        fullscreenControl={true}
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {markers.map((m) => (
          <InteractivePin
            key={m.id}
            item={m}
            isSelected={activeSelected === m.id}
            onSelect={handleSelect}
            onFavorite={onFavoriteMarker}
          />
        ))}
        {routeOrigin && routeDestination ? (
          <RouteLayer
            origin={routeOrigin}
            destination={routeDestination}
            travelMode={travelMode}
            onRouteSummary={onRouteSummary}
            onError={onRouteError}
          />
        ) : (
          fitMarkersWhenNoRoute && (
            <MapViewportFit markers={markers} selectedId={activeSelected} />
          )
        )}
      </GoogleMap>
    </div>
  );
}

/**
 * Reusable Places API (New) Autocomplete input backed by AutocompleteSuggestion
 * and AutocompleteSessionToken. Must be rendered inside <APIProvider>.
 */
export function PlacesAutocompleteInput({
  value,
  onChange,
  placeholder,
  id,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  id?: string;
}) {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedRef = useRef<string | null>(null);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!placesLib || !open) return;
    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    if (lastFetchedRef.current === trimmed) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedRef.current = trimmed;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          setSuggestions((res.suggestions ?? []).slice(0, 5));
        })
        .catch((err) => {
          if (cancelled) return;
          triggerQuotaBannerIfExhausted(err);
          setSuggestions([]);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, value, open]);

  const handleSelect = useCallback(
    (label: string) => {
      onChange(label);
      setOpen(false);
      setSuggestions([]);
      sessionTokenRef.current = null;
      lastFetchedRef.current = label;
    },
    [onChange],
  );

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        value={value}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 180)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
      />
      {open && suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
          {suggestions.map((s) => {
            const pred = s.placePrediction;
            if (!pred) return null;
            const text = pred.text.text;
            return (
              <li key={pred.placeId || text}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(text);
                  }}
                  className="w-full text-left px-3.5 py-2.5 text-sm text-[#0B192C] hover:bg-slate-50 flex items-center gap-2 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Helper hook for Places API (New) Text Search on explicit user submit.
 */
export function usePlacesTextSearch() {
  const placesLib = useMapsLibrary('places');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchPlaces = useCallback(
    async (textQuery: string): Promise<MapMarkerItem[]> => {
      if (!placesLib) {
        setError('Google Maps Places library is still loading.');
        return [];
      }
      const trimmed = textQuery.trim();
      if (!trimmed) return [];

      setLoading(true);
      setError(null);
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: trimmed,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'primaryTypeDisplayName', 'googleMapsURI'],
          maxResultCount: 10,
        });

        const mapped: MapMarkerItem[] = [];
        for (const p of places ?? []) {
          const loc = p.location;
          if (!loc) continue;
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

          mapped.push({
            id: p.id || `gmp-${lat}-${lng}`,
            name: p.displayName || 'Unnamed Place',
            address: p.formattedAddress || '',
            category: p.primaryTypeDisplayName || 'Place',
            latitude: lat,
            longitude: lng,
            mapsUrl: p.googleMapsURI ?? null,
            verificationStatus: 'verified_google_maps',
          });
        }
        return mapped;
      } catch (err) {
        triggerQuotaBannerIfExhausted(err);
        console.error('Places searchByText error:', err);
        setError('Unable to fetch live places right now. Try again shortly.');
        return [];
      } finally {
        setLoading(false);
      }
    },
    [placesLib],
  );

  return { searchPlaces, loading, error, ready: Boolean(placesLib) };
}

export { Route as RouteIcon };

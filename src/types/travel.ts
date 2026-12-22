export type VerificationStatus =
  | 'verified_google_maps'
  | 'ai_suggestion'
  | 'demo_sample'
  | 'unverified';

export type TripStatus =
  | 'Planned'
  | 'Upcoming'
  | 'Ongoing'
  | 'Completed'
  | 'Cancelled';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface BudgetBreakdown {
  transportation: number;
  accommodation: number;
  food: number;
  activities: number;
  other: number;
  totalEstimated: number;
  totalBudget: number;
  remainingBudget: number;
  isOverBudget: boolean;
  currency: CurrencyCode;
}

export interface RouteSummary {
  origin: string;
  destination: string;
  distanceKm?: number;
  durationMinutes?: number;
  travelMode?: 'DRIVING' | 'WALKING' | 'TRANSIT';
  verificationStatus: VerificationStatus;
  notes?: string;
}

export interface ItineraryPlace {
  id: string;
  name: string;
  category: string;
  address?: string;
  description: string;
  visitOrder: number;
  durationMinutes: number;
  estimatedCost: number;
  latitude?: number | null;
  longitude?: number | null;
  googlePlaceId?: string | null;
  mapsUrl?: string | null;
  verificationStatus: VerificationStatus;
}

export interface ItineraryDay {
  id: string;
  dayNumber: number;
  date?: string | null;
  title: string;
  summary: string;
  estimatedCost: number;
  places: ItineraryPlace[];
}

export interface TripRecord {
  id: string;
  title: string;
  origin: string;
  destination: string;
  startDate?: string | null;
  endDate?: string | null;
  durationDays: number;
  travelers: number;
  budget: number;
  currency: CurrencyCode;
  transportPreference: string;
  accommodationPreference: string;
  interests: string[];
  status: TripStatus;
  isDemo?: boolean;
  budgetBreakdown: BudgetBreakdown;
  routeSummary?: RouteSummary | null;
  travelTips: string[];
  days: ItineraryDay[];
  createdAt: string;
  updatedAt: string;
}

export interface FavoritePlace {
  id: string;
  placeKey: string;
  name: string;
  address: string;
  category: string;
  description: string;
  imageUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  googlePlaceId?: string | null;
  mapsUrl?: string | null;
  verificationStatus: VerificationStatus;
  createdAt?: string;
}

export interface SavedTravelPlan {
  id: string;
  tripId?: string | null;
  title: string;
  origin: string;
  destination: string;
  planData: TripRecord;
  budgetSummary: BudgetBreakdown;
  createdAt: string;
}

export interface ExtractedRequirements {
  origin?: string | null;
  destination?: string | null;
  durationDays?: number | null;
  budget?: number | null;
  currency?: CurrencyCode | null;
  travelers?: number | null;
  interests?: string[];
  transportPreference?: string | null;
  accommodationPreference?: string | null;
  travelDates?: string | null;
  missingDetails?: string[];
}

export interface GroundedPlaceCitation {
  name?: string;
  url: string;
  reviewSnippets?: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  extractedRequirements?: ExtractedRequirements | null;
  places?: GroundedPlaceCitation[];
  suggestedItinerary?: Partial<TripRecord> | null;
  verificationNote?: string;
  createdAt: string;
}

export interface ChatConversation {
  id: string;
  tripId?: string | null;
  title: string;
  extractedRequirements?: ExtractedRequirements | null;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
}

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  role: string;
  createdAt?: string;
}

export interface UserPreferences {
  defaultCurrency: CurrencyCode;
  travelStyle: string;
  preferredTransport: string;
  accommodationStyle: string;
  interests: string[];
}

export interface ExploreDestination {
  id: string;
  name: string;
  region: string;
  address: string;
  category: 'Nature' | 'Historical' | 'Adventure' | 'Family' | 'Restaurants' | 'Coastal';
  description: string;
  imageUrl?: string;
  latitude: number;
  longitude: number;
  estimatedEntryCost: number;
  bestTime: string;
  verificationStatus: VerificationStatus;
}

export type AppPage =
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'dashboard'
  | 'plan-trip'
  | 'assistant'
  | 'explore'
  | 'map'
  | 'my-trips'
  | 'trip-details'
  | 'saved-places'
  | 'favorites'
  | 'profile'
  | 'settings'
  | 'architecture'
  | 'not-found';

import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chatConversations,
  chatMessages,
  favoritePlaces,
  itineraryDays,
  itineraryPlaces,
  savedTravelPlans,
  trips,
  userPreferences,
  users,
} from './schema.ts';
import type {
  BudgetBreakdown,
  ChatMessage,
  CurrencyCode,
  ExtractedRequirements,
  GroundedPlaceCitation,
  ItineraryDay,
  RouteSummary,
  TripRecord,
  TripStatus,
  UserPreferences,
  VerificationStatus,
} from '../types/travel.ts';
import { calculateBudget } from '../lib/budget.ts';

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`Database error [${context}]:`, error);
  return new Error('Database operation failed. Please try again shortly.', { cause: error });
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  fullName?: string,
  avatarUrl?: string | null,
) {
  try {
    const safeEmail = email || `${uid}@traveler.local`;
    const safeName = fullName?.trim() || safeEmail.split('@')[0] || 'Traveler';
    const [user] = await db
      .insert(users)
      .values({
        uid,
        email: safeEmail,
        fullName: safeName,
        avatarUrl: avatarUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    await db
      .insert(userPreferences)
      .values({ userId: user.id })
      .onConflictDoNothing({ target: userPreferences.userId });

    return user;
  } catch (error) {
    throw sanitizeDbError('getOrCreateUser', error);
  }
}

export async function updateUserProfile(userId: string, fullName: string, avatarUrl?: string | null) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        fullName: fullName.trim().slice(0, 120),
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    throw sanitizeDbError('updateUserProfile', error);
  }
}

export async function getUserPreferencesByUserId(userId: string): Promise<UserPreferences> {
  try {
    const [row] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));
    if (!row) {
      return {
        defaultCurrency: 'INR',
        travelStyle: 'Balanced',
        preferredTransport: 'Car / Road Trip',
        accommodationStyle: 'Mid-range Hotel',
        interests: ['Nature', 'Historical'],
      };
    }
    return {
      defaultCurrency: (row.defaultCurrency as CurrencyCode) || 'INR',
      travelStyle: row.travelStyle,
      preferredTransport: row.preferredTransport,
      accommodationStyle: row.accommodationStyle,
      interests: row.interests ?? [],
    };
  } catch (error) {
    throw sanitizeDbError('getUserPreferencesByUserId', error);
  }
}

export async function upsertUserPreferences(userId: string, prefs: Partial<UserPreferences>) {
  try {
    const [updated] = await db
      .insert(userPreferences)
      .values({
        userId,
        defaultCurrency: prefs.defaultCurrency ?? 'INR',
        travelStyle: prefs.travelStyle ?? 'Balanced',
        preferredTransport: prefs.preferredTransport ?? 'Car / Road Trip',
        accommodationStyle: prefs.accommodationStyle ?? 'Mid-range Hotel',
        interests: prefs.interests ?? ['Nature', 'Historical'],
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          ...(prefs.defaultCurrency ? { defaultCurrency: prefs.defaultCurrency } : {}),
          ...(prefs.travelStyle ? { travelStyle: prefs.travelStyle } : {}),
          ...(prefs.preferredTransport ? { preferredTransport: prefs.preferredTransport } : {}),
          ...(prefs.accommodationStyle ? { accommodationStyle: prefs.accommodationStyle } : {}),
          ...(prefs.interests ? { interests: prefs.interests } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return updated;
  } catch (error) {
    throw sanitizeDbError('upsertUserPreferences', error);
  }
}

async function hydrateTrips(rows: Array<typeof trips.$inferSelect>): Promise<TripRecord[]> {
  if (rows.length === 0) return [];
  const hydrated: TripRecord[] = [];
  for (const tripRow of rows) {
    const dayRows = await db
      .select()
      .from(itineraryDays)
      .where(eq(itineraryDays.tripId, tripRow.id))
      .orderBy(asc(itineraryDays.dayNumber));

    const placeRows = await db
      .select()
      .from(itineraryPlaces)
      .where(eq(itineraryPlaces.tripId, tripRow.id))
      .orderBy(asc(itineraryPlaces.visitOrder));

    const days: ItineraryDay[] = dayRows.map((d) => ({
      id: d.id,
      dayNumber: d.dayNumber,
      date: d.date,
      title: d.title,
      summary: d.summary,
      estimatedCost: d.estimatedCost,
      places: placeRows
        .filter((p) => p.dayId === d.id)
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          address: p.address,
          description: p.description,
          visitOrder: p.visitOrder,
          durationMinutes: p.durationMinutes,
          estimatedCost: p.estimatedCost,
          latitude: p.latitude,
          longitude: p.longitude,
          googlePlaceId: p.googlePlaceId,
          mapsUrl: p.mapsUrl,
          verificationStatus: p.verificationStatus as VerificationStatus,
        })),
    }));

    hydrated.push({
      id: tripRow.id,
      title: tripRow.title,
      origin: tripRow.origin,
      destination: tripRow.destination,
      startDate: tripRow.startDate,
      endDate: tripRow.endDate,
      durationDays: tripRow.durationDays,
      travelers: tripRow.travelers,
      budget: tripRow.budget,
      currency: (tripRow.currency as CurrencyCode) || 'INR',
      transportPreference: tripRow.transportPreference,
      accommodationPreference: tripRow.accommodationPreference,
      interests: tripRow.interests ?? [],
      status: (tripRow.status as TripStatus) || 'Planned',
      isDemo: tripRow.isDemo,
      budgetBreakdown: tripRow.budgetBreakdown,
      routeSummary: tripRow.routeSummary ?? null,
      travelTips: tripRow.travelTips ?? [],
      days,
      createdAt: tripRow.createdAt.toISOString(),
      updatedAt: tripRow.updatedAt.toISOString(),
    });
  }
  return hydrated;
}

export async function listTripsForUser(userId: string): Promise<TripRecord[]> {
  try {
    const rows = await db
      .select()
      .from(trips)
      .where(eq(trips.userId, userId))
      .orderBy(desc(trips.updatedAt));
    return await hydrateTrips(rows);
  } catch (error) {
    throw sanitizeDbError('listTripsForUser', error);
  }
}

export async function getTripByIdForUser(userId: string, tripId: string): Promise<TripRecord | null> {
  try {
    const [row] = await db
      .select()
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)));
    if (!row) return null;
    const [hydrated] = await hydrateTrips([row]);
    return hydrated ?? null;
  } catch (error) {
    throw sanitizeDbError('getTripByIdForUser', error);
  }
}

export interface CreateTripInput {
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
  status?: TripStatus;
  isDemo?: boolean;
  budgetBreakdown: BudgetBreakdown;
  routeSummary?: RouteSummary | null;
  travelTips?: string[];
  days?: Array<{
    dayNumber: number;
    date?: string | null;
    title: string;
    summary: string;
    estimatedCost: number;
    places: Array<{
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
      verificationStatus?: VerificationStatus;
    }>;
  }>;
}

export async function createTripForUser(userId: string, input: CreateTripInput): Promise<TripRecord> {
  try {
    const normalizedBudget = calculateBudget({
      totalBudget: input.budget,
      transportation: input.budgetBreakdown.transportation,
      accommodation: input.budgetBreakdown.accommodation,
      food: input.budgetBreakdown.food,
      activities: input.budgetBreakdown.activities,
      other: input.budgetBreakdown.other,
      currency: input.currency,
    });

    const [created] = await db
      .insert(trips)
      .values({
        userId,
        title: input.title,
        origin: input.origin,
        destination: input.destination,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        durationDays: input.durationDays,
        travelers: input.travelers,
        budget: Math.round(input.budget),
        currency: input.currency,
        transportPreference: input.transportPreference,
        accommodationPreference: input.accommodationPreference,
        interests: input.interests,
        status: input.status ?? 'Planned',
        isDemo: input.isDemo ?? false,
        budgetBreakdown: normalizedBudget,
        routeSummary: input.routeSummary ?? null,
        travelTips: input.travelTips ?? [],
      })
      .returning();

    if (input.days && input.days.length > 0) {
      for (const day of input.days) {
        const [createdDay] = await db
          .insert(itineraryDays)
          .values({
            tripId: created.id,
            dayNumber: day.dayNumber,
            date: day.date ?? null,
            title: day.title,
            summary: day.summary,
            estimatedCost: Math.round(day.estimatedCost || 0),
          })
          .returning();

        if (day.places && day.places.length > 0) {
          await db.insert(itineraryPlaces).values(
            day.places.map((p, idx) => ({
              dayId: createdDay.id,
              tripId: created.id,
              name: p.name,
              category: p.category || 'Attraction',
              address: p.address || '',
              description: p.description || '',
              visitOrder: p.visitOrder || idx + 1,
              durationMinutes: Math.round(p.durationMinutes || 60),
              estimatedCost: Math.round(p.estimatedCost || 0),
              latitude: p.latitude ?? null,
              longitude: p.longitude ?? null,
              googlePlaceId: p.googlePlaceId ?? null,
              mapsUrl: p.mapsUrl ?? null,
              verificationStatus: p.verificationStatus || 'ai_suggestion',
            })),
          );
        }
      }
    }

    const [hydrated] = await hydrateTrips([created]);
    return hydrated;
  } catch (error) {
    throw sanitizeDbError('createTripForUser', error);
  }
}

export async function updateTripForUser(
  userId: string,
  tripId: string,
  patch: Partial<CreateTripInput>,
): Promise<TripRecord | null> {
  try {
    const existing = await getTripByIdForUser(userId, tripId);
    if (!existing) return null;

    const currency = patch.currency ?? existing.currency;
    const budget = patch.budget ?? existing.budget;
    const rawBreakdown = patch.budgetBreakdown ?? existing.budgetBreakdown;
    const budgetBreakdown = calculateBudget({
      totalBudget: budget,
      transportation: rawBreakdown.transportation,
      accommodation: rawBreakdown.accommodation,
      food: rawBreakdown.food,
      activities: rawBreakdown.activities,
      other: rawBreakdown.other,
      currency,
    });

    const [updated] = await db
      .update(trips)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.origin !== undefined ? { origin: patch.origin } : {}),
        ...(patch.destination !== undefined ? { destination: patch.destination } : {}),
        ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
        ...(patch.endDate !== undefined ? { endDate: patch.endDate } : {}),
        ...(patch.durationDays !== undefined ? { durationDays: patch.durationDays } : {}),
        ...(patch.travelers !== undefined ? { travelers: patch.travelers } : {}),
        budget: Math.round(budget),
        currency,
        ...(patch.transportPreference !== undefined
          ? { transportPreference: patch.transportPreference }
          : {}),
        ...(patch.accommodationPreference !== undefined
          ? { accommodationPreference: patch.accommodationPreference }
          : {}),
        ...(patch.interests !== undefined ? { interests: patch.interests } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        budgetBreakdown,
        ...(patch.routeSummary !== undefined ? { routeSummary: patch.routeSummary } : {}),
        ...(patch.travelTips !== undefined ? { travelTips: patch.travelTips } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning();

    if (patch.days) {
      await db.delete(itineraryDays).where(eq(itineraryDays.tripId, tripId));
      for (const day of patch.days) {
        const [createdDay] = await db
          .insert(itineraryDays)
          .values({
            tripId,
            dayNumber: day.dayNumber,
            date: day.date ?? null,
            title: day.title,
            summary: day.summary,
            estimatedCost: Math.round(day.estimatedCost || 0),
          })
          .returning();

        if (day.places && day.places.length > 0) {
          await db.insert(itineraryPlaces).values(
            day.places.map((p, idx) => ({
              dayId: createdDay.id,
              tripId,
              name: p.name,
              category: p.category || 'Attraction',
              address: p.address || '',
              description: p.description || '',
              visitOrder: p.visitOrder || idx + 1,
              durationMinutes: Math.round(p.durationMinutes || 60),
              estimatedCost: Math.round(p.estimatedCost || 0),
              latitude: p.latitude ?? null,
              longitude: p.longitude ?? null,
              googlePlaceId: p.googlePlaceId ?? null,
              mapsUrl: p.mapsUrl ?? null,
              verificationStatus: p.verificationStatus || 'ai_suggestion',
            })),
          );
        }
      }
    }

    const [hydrated] = await hydrateTrips([updated]);
    return hydrated;
  } catch (error) {
    throw sanitizeDbError('updateTripForUser', error);
  }
}

export async function deleteTripForUser(userId: string, tripId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning({ id: trips.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteTripForUser', error);
  }
}

export async function listFavoritesForUser(userId: string) {
  try {
    const rows = await db
      .select()
      .from(favoritePlaces)
      .where(eq(favoritePlaces.userId, userId))
      .orderBy(desc(favoritePlaces.createdAt));
    return rows.map((r) => ({
      id: r.id,
      placeKey: r.placeKey,
      name: r.name,
      address: r.address,
      category: r.category,
      description: r.description,
      imageUrl: r.imageUrl,
      latitude: r.latitude,
      longitude: r.longitude,
      googlePlaceId: r.googlePlaceId,
      mapsUrl: r.mapsUrl,
      verificationStatus: r.verificationStatus as VerificationStatus,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('listFavoritesForUser', error);
  }
}

export async function addFavoriteForUser(
  userId: string,
  place: {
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
    verificationStatus?: VerificationStatus;
  },
) {
  try {
    const [row] = await db
      .insert(favoritePlaces)
      .values({
        userId,
        placeKey: place.placeKey,
        name: place.name,
        address: place.address,
        category: place.category,
        description: place.description,
        imageUrl: place.imageUrl ?? null,
        latitude: place.latitude ?? null,
        longitude: place.longitude ?? null,
        googlePlaceId: place.googlePlaceId ?? null,
        mapsUrl: place.mapsUrl ?? null,
        verificationStatus: place.verificationStatus ?? 'demo_sample',
      })
      .onConflictDoUpdate({
        target: [favoritePlaces.userId, favoritePlaces.placeKey],
        set: {
          name: place.name,
          address: place.address,
          category: place.category,
          description: place.description,
        },
      })
      .returning();
    return {
      ...row,
      verificationStatus: row.verificationStatus as VerificationStatus,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('addFavoriteForUser', error);
  }
}

export async function removeFavoriteForUser(userId: string, favoriteId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(favoritePlaces)
      .where(and(eq(favoritePlaces.id, favoriteId), eq(favoritePlaces.userId, userId)))
      .returning({ id: favoritePlaces.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('removeFavoriteForUser', error);
  }
}

export async function listConversationsForUser(userId: string) {
  try {
    const rows = await db
      .select()
      .from(chatConversations)
      .where(eq(chatConversations.userId, userId))
      .orderBy(desc(chatConversations.updatedAt));
    return rows.map((r) => ({
      id: r.id,
      tripId: r.tripId,
      title: r.title,
      extractedRequirements: r.extractedRequirements,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('listConversationsForUser', error);
  }
}

export async function getConversationForUser(userId: string, conversationId: string) {
  try {
    const [conv] = await db
      .select()
      .from(chatConversations)
      .where(and(eq(chatConversations.id, conversationId), eq(chatConversations.userId, userId)));
    if (!conv) return null;
    const msgRows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.conversationId, conv.id))
      .orderBy(asc(chatMessages.createdAt));
    return {
      id: conv.id,
      tripId: conv.tripId,
      title: conv.title,
      extractedRequirements: conv.extractedRequirements,
      lastInteractionId: conv.lastInteractionId,
      createdAt: conv.createdAt.toISOString(),
      updatedAt: conv.updatedAt.toISOString(),
      messages: msgRows.map((m): ChatMessage => ({
        id: m.id,
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content,
        extractedRequirements: m.extractedRequirements,
        places: m.places ?? [],
        suggestedItinerary: m.suggestedItinerary,
        verificationNote: m.verificationNote ?? undefined,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    throw sanitizeDbError('getConversationForUser', error);
  }
}

export async function createOrUpdateConversation(
  userId: string,
  opts: {
    conversationId?: string;
    title?: string;
    tripId?: string | null;
    extractedRequirements?: ExtractedRequirements | null;
    lastInteractionId?: string | null;
  },
) {
  try {
    if (opts.conversationId) {
      const [existing] = await db
        .select()
        .from(chatConversations)
        .where(
          and(eq(chatConversations.id, opts.conversationId), eq(chatConversations.userId, userId)),
        );
      if (existing) {
        const [updated] = await db
          .update(chatConversations)
          .set({
            ...(opts.extractedRequirements !== undefined
              ? { extractedRequirements: opts.extractedRequirements }
              : {}),
            ...(opts.lastInteractionId !== undefined
              ? { lastInteractionId: opts.lastInteractionId }
              : {}),
            updatedAt: new Date(),
          })
          .where(eq(chatConversations.id, existing.id))
          .returning();
        return updated;
      }
    }

    const [created] = await db
      .insert(chatConversations)
      .values({
        userId,
        tripId: opts.tripId ?? null,
        title: (opts.title || 'Travel Planning Chat').slice(0, 120),
        extractedRequirements: opts.extractedRequirements ?? null,
        lastInteractionId: opts.lastInteractionId ?? null,
      })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('createOrUpdateConversation', error);
  }
}

export async function appendChatMessage(
  conversationId: string,
  msg: {
    role: 'user' | 'assistant';
    content: string;
    extractedRequirements?: ExtractedRequirements | null;
    places?: GroundedPlaceCitation[];
    suggestedItinerary?: Partial<TripRecord> | null;
    verificationNote?: string | null;
  },
) {
  try {
    const [created] = await db
      .insert(chatMessages)
      .values({
        conversationId,
        role: msg.role,
        content: msg.content,
        extractedRequirements: msg.extractedRequirements ?? null,
        places: msg.places ?? [],
        suggestedItinerary: msg.suggestedItinerary ?? null,
        verificationNote: msg.verificationNote ?? null,
      })
      .returning();
    return created;
  } catch (error) {
    throw sanitizeDbError('appendChatMessage', error);
  }
}

export async function listSavedPlansForUser(userId: string) {
  try {
    const rows = await db
      .select()
      .from(savedTravelPlans)
      .where(eq(savedTravelPlans.userId, userId))
      .orderBy(desc(savedTravelPlans.createdAt));
    return rows.map((r) => ({
      id: r.id,
      tripId: r.tripId,
      title: r.title,
      origin: r.origin,
      destination: r.destination,
      planData: r.planData,
      budgetSummary: r.budgetSummary,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('listSavedPlansForUser', error);
  }
}

export async function createSavedPlanForUser(
  userId: string,
  plan: {
    tripId?: string | null;
    title: string;
    origin: string;
    destination: string;
    planData: TripRecord;
    budgetSummary: BudgetBreakdown;
  },
) {
  try {
    const [created] = await db
      .insert(savedTravelPlans)
      .values({
        userId,
        tripId: plan.tripId ?? null,
        title: plan.title,
        origin: plan.origin,
        destination: plan.destination,
        planData: plan.planData,
        budgetSummary: plan.budgetSummary,
      })
      .returning();
    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('createSavedPlanForUser', error);
  }
}

export async function deleteSavedPlanForUser(userId: string, planId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(savedTravelPlans)
      .where(and(eq(savedTravelPlans.id, planId), eq(savedTravelPlans.userId, userId)))
      .returning({ id: savedTravelPlans.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteSavedPlanForUser', error);
  }
}

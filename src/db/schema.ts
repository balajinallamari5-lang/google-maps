import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type {
  BudgetBreakdown,
  ExtractedRequirements,
  GroundedPlaceCitation,
  RouteSummary,
  TripRecord,
} from '../types/travel.ts';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default('Traveler'),
  avatarUrl: text('avatar_url'),
  role: text('role').notNull().default('user'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  defaultCurrency: text('default_currency').notNull().default('INR'),
  travelStyle: text('travel_style').notNull().default('Balanced'),
  preferredTransport: text('preferred_transport').notNull().default('Car / Road Trip'),
  accommodationStyle: text('accommodation_style').notNull().default('Mid-range Hotel'),
  interests: jsonb('interests').$type<string[]>().notNull().default(['Nature', 'Historical']),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const trips = pgTable(
  'trips',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    origin: text('origin').notNull(),
    destination: text('destination').notNull(),
    startDate: text('start_date'),
    endDate: text('end_date'),
    durationDays: integer('duration_days').notNull().default(3),
    travelers: integer('travelers').notNull().default(2),
    budget: integer('budget').notNull().default(10000),
    currency: text('currency').notNull().default('INR'),
    transportPreference: text('transport_preference').notNull().default('Road Trip (Car)'),
    accommodationPreference: text('accommodation_preference').notNull().default('Mid-range Hotel'),
    interests: jsonb('interests').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('Planned'),
    isDemo: boolean('is_demo').notNull().default(false),
    budgetBreakdown: jsonb('budget_breakdown').$type<BudgetBreakdown>().notNull(),
    routeSummary: jsonb('route_summary').$type<RouteSummary | null>(),
    travelTips: jsonb('travel_tips').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('trips_user_id_idx').on(table.userId)],
);

export const itineraryDays = pgTable(
  'itinerary_days',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tripId: uuid('trip_id')
      .references(() => trips.id, { onDelete: 'cascade' })
      .notNull(),
    dayNumber: integer('day_number').notNull(),
    date: text('date'),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    estimatedCost: integer('estimated_cost').notNull().default(0),
  },
  (table) => [index('itinerary_days_trip_id_idx').on(table.tripId)],
);

export const itineraryPlaces = pgTable(
  'itinerary_places',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    dayId: uuid('day_id')
      .references(() => itineraryDays.id, { onDelete: 'cascade' })
      .notNull(),
    tripId: uuid('trip_id')
      .references(() => trips.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    category: text('category').notNull().default('Attraction'),
    address: text('address').notNull().default(''),
    description: text('description').notNull().default(''),
    visitOrder: integer('visit_order').notNull().default(1),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    estimatedCost: integer('estimated_cost').notNull().default(0),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    googlePlaceId: text('google_place_id'),
    mapsUrl: text('maps_url'),
    verificationStatus: text('verification_status').notNull().default('ai_suggestion'),
  },
  (table) => [
    index('itinerary_places_day_id_idx').on(table.dayId),
    index('itinerary_places_trip_id_idx').on(table.tripId),
  ],
);

export const favoritePlaces = pgTable(
  'favorite_places',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    placeKey: text('place_key').notNull(),
    name: text('name').notNull(),
    address: text('address').notNull().default(''),
    category: text('category').notNull().default('Destination'),
    description: text('description').notNull().default(''),
    imageUrl: text('image_url'),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    googlePlaceId: text('google_place_id'),
    mapsUrl: text('maps_url'),
    verificationStatus: text('verification_status').notNull().default('demo_sample'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('favorite_places_user_key_idx').on(table.userId, table.placeKey)],
);

export const chatConversations = pgTable(
  'chat_conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tripId: uuid('trip_id').references(() => trips.id, { onDelete: 'set null' }),
    title: text('title').notNull().default('New Travel Plan Chat'),
    extractedRequirements: jsonb('extracted_requirements').$type<ExtractedRequirements | null>(),
    lastInteractionId: text('last_interaction_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('chat_conversations_user_id_idx').on(table.userId)],
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .references(() => chatConversations.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    content: text('content').notNull(),
    extractedRequirements: jsonb('extracted_requirements').$type<ExtractedRequirements | null>(),
    places: jsonb('places').$type<GroundedPlaceCitation[]>().default([]),
    suggestedItinerary: jsonb('suggested_itinerary').$type<Partial<TripRecord> | null>(),
    verificationNote: text('verification_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('chat_messages_conv_id_idx').on(table.conversationId)],
);

export const savedTravelPlans = pgTable(
  'saved_travel_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tripId: uuid('trip_id').references(() => trips.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    origin: text('origin').notNull(),
    destination: text('destination').notNull(),
    planData: jsonb('plan_data').$type<TripRecord>().notNull(),
    budgetSummary: jsonb('budget_summary').$type<BudgetBreakdown>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('saved_travel_plans_user_id_idx').on(table.userId)],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(userPreferences),
  trips: many(trips),
  favorites: many(favoritePlaces),
  conversations: many(chatConversations),
  savedPlans: many(savedTravelPlans),
}));

export const tripsRelations = relations(trips, ({ one, many }) => ({
  user: one(users, { fields: [trips.userId], references: [users.id] }),
  days: many(itineraryDays),
}));

export const itineraryDaysRelations = relations(itineraryDays, ({ one, many }) => ({
  trip: one(trips, { fields: [itineraryDays.tripId], references: [trips.id] }),
  places: many(itineraryPlaces),
}));

export const itineraryPlacesRelations = relations(itineraryPlaces, ({ one }) => ({
  day: one(itineraryDays, { fields: [itineraryPlaces.dayId], references: [itineraryDays.id] }),
  trip: one(trips, { fields: [itineraryPlaces.tripId], references: [trips.id] }),
}));

export const chatConversationsRelations = relations(chatConversations, ({ one, many }) => ({
  user: one(users, { fields: [chatConversations.userId], references: [users.id] }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  conversation: one(chatConversations, {
    fields: [chatMessages.conversationId],
    references: [chatConversations.id],
  }),
}));

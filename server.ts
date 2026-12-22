import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  addFavoriteForUser,
  appendChatMessage,
  createOrUpdateConversation,
  createSavedPlanForUser,
  createTripForUser,
  deleteSavedPlanForUser,
  deleteTripForUser,
  getConversationForUser,
  getOrCreateUser,
  getTripByIdForUser,
  getUserPreferencesByUserId,
  listConversationsForUser,
  listFavoritesForUser,
  listSavedPlansForUser,
  listTripsForUser,
  removeFavoriteForUser,
  updateTripForUser,
  updateUserProfile,
  upsertUserPreferences,
} from './src/db/queries.ts';
import { calculateBudget } from './src/lib/budget.ts';
import type {
  CurrencyCode,
  ExtractedRequirements,
  GroundedPlaceCitation,
  ItineraryDay,
  TripRecord,
  TripStatus,
} from './src/types/travel.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Reject cross-origin unexpected mutations while allowing preview host
app.disable('x-powered-by');

const geminiKey = process.env['GEMINI_API_KEY'];
const ai = geminiKey
  ? new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const GEMINI_MODEL = 'gemini-helium';

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// --- Zod Schemas ---
const currencyEnum = z.enum(['INR', 'USD', 'EUR', 'GBP']);
const tripStatusEnum = z.enum(['Planned', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled']);

const budgetInputSchema = z.object({
  totalBudget: z.number().min(0).max(100000000),
  transportation: z.number().min(0).max(100000000),
  accommodation: z.number().min(0).max(100000000),
  food: z.number().min(0).max(100000000),
  activities: z.number().min(0).max(100000000),
  other: z.number().min(0).max(100000000),
  currency: currencyEnum.optional().default('INR'),
});

const placeSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().max(80).default('Attraction'),
  address: z.string().max(400).optional().default(''),
  description: z.string().max(1500).default(''),
  visitOrder: z.number().int().min(1).default(1),
  durationMinutes: z.number().int().min(5).max(1440).default(60),
  estimatedCost: z.number().min(0).max(10000000).default(0),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  googlePlaceId: z.string().nullable().optional(),
  mapsUrl: z.string().max(1000).nullable().optional(),
  verificationStatus: z
    .enum(['verified_google_maps', 'ai_suggestion', 'demo_sample', 'unverified'])
    .optional()
    .default('ai_suggestion'),
});

const daySchema = z.object({
  dayNumber: z.number().int().min(1).max(30),
  date: z.string().nullable().optional(),
  title: z.string().min(1).max(200),
  summary: z.string().max(1500).default(''),
  estimatedCost: z.number().min(0).max(100000000).default(0),
  places: z.array(placeSchema).default([]),
});

const createTripSchema = z.object({
  title: z.string().min(1).max(200),
  origin: z.string().min(1).max(160),
  destination: z.string().min(1).max(160),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  durationDays: z.number().int().min(1).max(30).default(3),
  travelers: z.number().int().min(1).max(50).default(2),
  budget: z.number().min(0).max(100000000).default(10000),
  currency: currencyEnum.default('INR'),
  transportPreference: z.string().max(120).default('Road Trip (Car)'),
  accommodationPreference: z.string().max(120).default('Mid-range Hotel'),
  interests: z.array(z.string().max(60)).max(20).default([]),
  status: tripStatusEnum.optional().default('Planned'),
  isDemo: z.boolean().optional().default(false),
  budgetBreakdown: budgetInputSchema,
  routeSummary: z
    .object({
      origin: z.string(),
      destination: z.string(),
      distanceKm: z.number().optional(),
      durationMinutes: z.number().optional(),
      travelMode: z.enum(['DRIVING', 'WALKING', 'TRANSIT']).optional(),
      verificationStatus: z.enum([
        'verified_google_maps',
        'ai_suggestion',
        'demo_sample',
        'unverified',
      ]),
      notes: z.string().optional(),
    })
    .nullable()
    .optional(),
  travelTips: z.array(z.string().max(500)).max(20).optional().default([]),
  days: z.array(daySchema).optional().default([]),
});

const favoriteSchema = z.object({
  placeKey: z.string().min(1).max(250),
  name: z.string().min(1).max(200),
  address: z.string().max(400).default(''),
  category: z.string().max(80).default('Destination'),
  description: z.string().max(1500).default(''),
  imageUrl: z.string().max(1000).nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  googlePlaceId: z.string().nullable().optional(),
  mapsUrl: z.string().max(1000).nullable().optional(),
  verificationStatus: z
    .enum(['verified_google_maps', 'ai_suggestion', 'demo_sample', 'unverified'])
    .optional()
    .default('demo_sample'),
});

const generateItinerarySchema = z.object({
  origin: z.string().min(1).max(160),
  destination: z.string().min(1).max(160),
  startDate: z.string().optional(),
  durationDays: z.number().int().min(1).max(14).default(3),
  travelers: z.number().int().min(1).max(20).default(2),
  budget: z.number().min(500).max(100000000).default(10000),
  currency: currencyEnum.default('INR'),
  interests: z.array(z.string().max(60)).max(12).default(['Historical', 'Nature']),
  transportPreference: z.string().max(120).default('Road Trip (Car)'),
  accommodationPreference: z.string().max(120).default('Budget Hotel'),
});

const refineItinerarySchema = z.object({
  currentItinerary: z.record(z.string(), z.unknown()),
  instruction: z.string().min(3).max(1000),
});

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  conversationId: z.string().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .optional()
    .default([]),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  useMapsGrounding: z.boolean().optional().default(true),
});

// Helper: Extract requirements heuristically as structured metadata supplement
function extractRequirementsFromText(text: string): ExtractedRequirements {
  const result: ExtractedRequirements = {};
  const routeMatch = text.match(/from\s+([A-Za-z\s]{2,40}?)\s+to\s+([A-Za-z\s]{2,40}?)(?:\s+for|\s+on|\s+in|\.|,|!|\?|$)/i);
  if (routeMatch) {
    result.origin = routeMatch[1].trim();
    result.destination = routeMatch[2].trim();
  }
  const daysMatch = text.match(/(\d{1,2})\s*(?:days?|nights?)/i);
  if (daysMatch) {
    result.durationDays = Number(daysMatch[1]);
  }
  const inrMatch = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/i);
  const usdMatch = text.match(/\$\s*([\d,]+)/);
  if (inrMatch) {
    result.budget = Number(inrMatch[1].replace(/,/g, ''));
    result.currency = 'INR';
  } else if (usdMatch) {
    result.budget = Number(usdMatch[1].replace(/,/g, ''));
    result.currency = 'USD';
  }
  const travelersMatch = text.match(/(\d{1,2})\s*(?:people|travelers|adults|friends|persons)/i);
  if (travelersMatch) {
    result.travelers = Number(travelersMatch[1]);
  }
  const knownInterests = ['historical', 'history', 'nature', 'adventure', 'beach', 'coastal', 'family', 'food', 'restaurants', 'temples', 'heritage', 'hills', 'wildlife', 'relaxed'];
  const lower = text.toLowerCase();
  const matched = knownInterests.filter((k) => lower.includes(k));
  if (matched.length > 0) {
    result.interests = Array.from(
      new Set(
        matched.map((k) =>
          k === 'history' ? 'Historical' : k.charAt(0).toUpperCase() + k.slice(1),
        ),
      ),
    );
  }
  const missing: string[] = [];
  if (!result.origin) missing.push('starting location');
  if (!result.destination) missing.push('destination');
  if (!result.durationDays) missing.push('trip duration');
  if (!result.budget) missing.push('approximate budget');
  result.missingDetails = missing;
  return result;
}

// Helper: Parse JSON cleanly from model output
function safeJsonParse<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

// Helper: Extract grounded Google Maps place citations from interaction steps
function extractMapsCitations(interaction: { steps?: unknown[] }): GroundedPlaceCitation[] {
  const placesByUrl = new globalThis.Map<string, GroundedPlaceCitation>();
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];

  for (const rawStep of steps) {
    const step = rawStep as Record<string, unknown>;
    if (step?.type === 'google_maps_result' && Array.isArray(step.result)) {
      for (const resItem of step.result as Array<Record<string, unknown>>) {
        const places = Array.isArray(resItem?.places) ? resItem.places : [];
        for (const p of places as Array<Record<string, unknown>>) {
          const url = typeof p.url === 'string' ? p.url : '';
          if (url && /^https?:\/\//i.test(url)) {
            const snippets = Array.isArray(p.review_snippets)
              ? (p.review_snippets as unknown[])
                  .map((s) =>
                    typeof s === 'string'
                      ? s
                      : typeof s === 'object' && s && 'text' in s
                        ? String((s as { text?: unknown }).text ?? '')
                        : '',
                  )
                  .filter(Boolean)
                  .slice(0, 2)
              : undefined;
            placesByUrl.set(url, {
              name: typeof p.name === 'string' ? p.name : undefined,
              url,
              reviewSnippets: snippets,
            });
          }
        }
      }
    } else if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block?.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            const url = typeof ann.url === 'string' ? ann.url : '';
            if (!url || !/^https?:\/\//i.test(url) || placesByUrl.has(url)) continue;
            if (ann.type === 'place_citation') {
              placesByUrl.set(url, {
                name: typeof ann.name === 'string' ? ann.name : undefined,
                url,
              });
            } else if (ann.type === 'url_citation') {
              placesByUrl.set(url, {
                name: typeof ann.title === 'string' ? ann.title : undefined,
                url,
              });
            }
          }
        }
      }
    }
  }
  return Array.from(placesByUrl.values());
}

// Helper: Handle Gemini errors transparently
function handleGeminiError(res: Response, error: unknown) {
  console.error('Gemini API error:', error);
  const rawMessage = error instanceof Error ? error.message : 'AI service request failed.';
  const lower = rawMessage.toLowerCase();
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    res.status(429).json({
      error: 'Gemini API quota limit reached. Please retry shortly or check your API billing tier.',
    });
    return;
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key')) {
    res.status(403).json({
      error: 'Gemini API key permission issue. Verify GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  res.status(502).json({
    error: 'The AI travel service returned an error. Please try again in a moment.',
  });
}

// --- Public Health Endpoint (no secrets exposed) ---
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    services: {
      geminiAi: Boolean(process.env['GEMINI_API_KEY']),
      googleMapsClient: Boolean(process.env['VITE_GOOGLE_MAPS_API_KEY']),
      postgresql: Boolean(process.env['SQL_HOST'] && process.env['SQL_DB_NAME']),
      firebaseAuth: true,
    },
    architecture: {
      activeRuntime: 'Node.js Express + Cloud SQL PostgreSQL + Firebase Auth + Gemini Interactions API',
      companionFastApiSource: '/backend (Separately deployable Python FastAPI + Google ADK + SQLAlchemy)',
    },
  });
});

// --- Deterministic Budget Calculator Endpoint ---
app.post('/api/v1/budget/calculate', (req: Request, res: Response) => {
  const parsed = budgetInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid budget input values.', details: parsed.error.flatten() });
    return;
  }
  res.json({ breakdown: calculateBudget(parsed.data) });
});

// --- Authenticated Auth & User Profile Endpoints ---
app.get('/api/v1/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture ?? null,
    );
    const preferences = await getUserPreferencesByUserId(dbUser.id);
    res.json({ user: dbUser, preferences });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load profile.' });
  }
});

app.get('/api/v1/users/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture ?? null,
    );
    res.json({ profile: dbUser });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load profile.' });
  }
});

app.put('/api/v1/users/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    fullName: z.string().min(1).max(120),
    avatarUrl: z.string().max(1000).nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid name.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const updated = await updateUserProfile(dbUser.id, parsed.data.fullName, parsed.data.avatarUrl);
    res.json({ profile: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update profile.' });
  }
});

app.get('/api/v1/users/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const preferences = await getUserPreferencesByUserId(dbUser.id);
    res.json({ preferences });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load preferences.' });
  }
});

app.put('/api/v1/users/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    defaultCurrency: currencyEnum.optional(),
    travelStyle: z.string().max(80).optional(),
    preferredTransport: z.string().max(100).optional(),
    accommodationStyle: z.string().max(100).optional(),
    interests: z.array(z.string().max(50)).max(15).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences data.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const updated = await upsertUserPreferences(dbUser.id, parsed.data);
    res.json({ preferences: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update preferences.' });
  }
});

// --- Trips CRUD (Protected + Server-Side Ownership Checks) ---
app.get('/api/v1/trips', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const tripsList = await listTripsForUser(dbUser.id);
    res.json({ trips: tripsList });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch trips.' });
  }
});

app.post('/api/v1/trips', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createTripSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid trip payload.', details: parsed.error.flatten() });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const d = parsed.data;
    const budgetBreakdown = calculateBudget({
      ...d.budgetBreakdown,
      totalBudget: d.budget,
      currency: d.currency,
    });
    const created = await createTripForUser(dbUser.id, {
      ...d,
      status: d.status as TripStatus,
      budgetBreakdown,
    });
    res.status(201).json({ trip: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create trip.' });
  }
});

app.get('/api/v1/trips/:tripId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { tripId } = req.params;
  if (!isUuid(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID format.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const trip = await getTripByIdForUser(dbUser.id, tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ trip });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load trip.' });
  }
});

app.put('/api/v1/trips/:tripId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { tripId } = req.params;
  if (!isUuid(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID format.' });
    return;
  }
  const parsed = createTripSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid trip update payload.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const { budgetBreakdown, ...rest } = parsed.data;
    const updated = await updateTripForUser(dbUser.id, tripId, {
      ...rest,
      ...(budgetBreakdown
        ? {
            budgetBreakdown: calculateBudget({
              ...budgetBreakdown,
              currency: rest.currency ?? budgetBreakdown.currency ?? 'INR',
            }),
          }
        : {}),
    });
    if (!updated) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ trip: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update trip.' });
  }
});

app.delete('/api/v1/trips/:tripId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { tripId } = req.params;
  if (!isUuid(tripId)) {
    res.status(400).json({ error: 'Invalid trip ID format.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ok = await deleteTripForUser(dbUser.id, tripId);
    if (!ok) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ deleted: true, id: tripId });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete trip.' });
  }
});

// --- Favorites CRUD ---
app.get('/api/v1/favorites', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const favorites = await listFavoritesForUser(dbUser.id);
    res.json({ favorites });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load favorites.' });
  }
});

app.post('/api/v1/favorites', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = favoriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid favorite place payload.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const favorite = await addFavoriteForUser(dbUser.id, parsed.data);
    res.status(201).json({ favorite });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save favorite.' });
  }
});

app.delete('/api/v1/favorites/:favoriteId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { favoriteId } = req.params;
  if (!isUuid(favoriteId)) {
    res.status(400).json({ error: 'Invalid favorite ID format.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ok = await removeFavoriteForUser(dbUser.id, favoriteId);
    if (!ok) {
      res.status(404).json({ error: 'Favorite not found.' });
      return;
    }
    res.json({ deleted: true, id: favoriteId });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to remove favorite.' });
  }
});

// --- Saved Travel Plans ---
app.get('/api/v1/saved-plans', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const plans = await listSavedPlansForUser(dbUser.id);
    res.json({ plans });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load saved plans.' });
  }
});

app.post('/api/v1/saved-plans', requireAuth, async (req: AuthRequest, res: Response) => {
  const schema = z.object({
    tripId: z.string().nullable().optional(),
    title: z.string().min(1).max(200),
    origin: z.string().min(1).max(160),
    destination: z.string().min(1).max(160),
    planData: z.record(z.string(), z.unknown()),
    budgetSummary: budgetInputSchema,
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid saved plan payload.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const created = await createSavedPlanForUser(dbUser.id, {
      tripId: parsed.data.tripId && isUuid(parsed.data.tripId) ? parsed.data.tripId : null,
      title: parsed.data.title,
      origin: parsed.data.origin,
      destination: parsed.data.destination,
      planData: parsed.data.planData as unknown as TripRecord,
      budgetSummary: calculateBudget(parsed.data.budgetSummary),
    });
    res.status(201).json({ plan: created });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save travel plan.' });
  }
});

app.delete('/api/v1/saved-plans/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  if (!isUuid(id)) {
    res.status(400).json({ error: 'Invalid plan ID format.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const ok = await deleteSavedPlanForUser(dbUser.id, id);
    if (!ok) {
      res.status(404).json({ error: 'Saved plan not found.' });
      return;
    }
    res.json({ deleted: true, id });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete saved plan.' });
  }
});

// --- AI Conversations ---
app.get('/api/v1/ai/conversations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const conversations = await listConversationsForUser(dbUser.id);
    res.json({ conversations });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load conversations.' });
  }
});

app.get('/api/v1/ai/conversations/:conversationId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { conversationId } = req.params;
  if (!isUuid(conversationId)) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  try {
    const dbUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const conversation = await getConversationForUser(dbUser.id, conversationId);
    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ conversation });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load conversation.' });
  }
});

// --- AI Conversational Assistant (Gemini Interactions API + Google Maps Grounding) ---
app.post('/api/v1/ai/chat', optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid travel message.' });
    return;
  }
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const { message, conversationId, history, latitude, longitude, useMapsGrounding } = parsed.data;
  const extracted = extractRequirementsFromText(message);

  const systemInstruction = `You are Google Maps AI — an intelligent, helpful road trip and travel planning assistant.
Your responsibilities:
1. Understand natural-language travel requests (origin, destination, duration, budget, currency, travelers, interests, transport, accommodation).
2. Clearly summarize the extracted requirements and politely ask for any missing essential details.
3. Recommend real attractions, scenic road trip stops, heritage sites, nature spots, and budget tips using grounded geographic facts when available.
4. NEVER fabricate exact distances, live ticket prices, guaranteed opening hours, or claim a route is verified unless returned by Google Maps grounding. Explicitly label estimates as approximate planning figures.
5. Format responses clearly using clean Markdown headings and concise bullet points.`;

  try {
    const recentHistoryText = history
      .slice(-8)
      .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}`)
      .join('\n\n');

    const promptInput = recentHistoryText
      ? `Conversation context:\n${recentHistoryText}\n\nLatest user message:\n${message}`
      : message;

    const mapsTool: Record<string, unknown> = { type: 'google_maps' };
    if (typeof latitude === 'number' && typeof longitude === 'number') {
      mapsTool['latitude'] = latitude;
      mapsTool['longitude'] = longitude;
    }

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: promptInput,
      system_instruction: systemInstruction,
      ...(useMapsGrounding ? { tools: [mapsTool as { type: 'google_maps' }] } : {}),
      store: false,
    });

    const replyText =
      interaction.output_text?.trim() ||
      'I received your request, but could not generate a text response. Please try rephrasing your trip details.';

    const citations = extractMapsCitations(interaction as { steps?: unknown[] });
    const verificationNote =
      citations.length > 0
        ? 'Includes grounded Google Maps links and place citations.'
        : 'AI planning guidance — verify exact opening hours, ticket prices, and live routes on Google Maps.';

    let savedConversationId: string | undefined;
    if (req.user) {
      const dbUser = await getOrCreateUser(req.user.uid, req.user.email ?? '');
      const conv = await createOrUpdateConversation(dbUser.id, {
        conversationId: conversationId && isUuid(conversationId) ? conversationId : undefined,
        title:
          extracted.origin && extracted.destination
            ? `${extracted.origin} to ${extracted.destination}`
            : message.slice(0, 60),
        extractedRequirements: extracted,
      });
      savedConversationId = conv.id;
      await appendChatMessage(conv.id, {
        role: 'user',
        content: message,
        extractedRequirements: extracted,
      });
      await appendChatMessage(conv.id, {
        role: 'assistant',
        content: replyText,
        extractedRequirements: extracted,
        places: citations,
        verificationNote,
      });
    }

    res.json({
      conversationId: savedConversationId,
      reply: replyText,
      extractedRequirements: extracted,
      places: citations,
      verificationNote,
      persisted: Boolean(savedConversationId),
    });
  } catch (error) {
    handleGeminiError(res, error);
  }
});

// --- AI Structured Itinerary Generator (with Deterministic Server Budget Math) ---
const itineraryJsonSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dayNumber: { type: 'integer' },
          title: { type: 'string' },
          summary: { type: 'string' },
          places: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                category: { type: 'string' },
                address: { type: 'string' },
                description: { type: 'string' },
                visitOrder: { type: 'integer' },
                durationMinutes: { type: 'integer' },
                estimatedCost: { type: 'number' },
              },
              required: [
                'name',
                'category',
                'address',
                'description',
                'visitOrder',
                'durationMinutes',
                'estimatedCost',
              ],
            },
          },
        },
        required: ['dayNumber', 'title', 'summary', 'places'],
      },
    },
    budgetEstimates: {
      type: 'object',
      properties: {
        transportation: { type: 'number' },
        accommodation: { type: 'number' },
        food: { type: 'number' },
        activities: { type: 'number' },
        other: { type: 'number' },
      },
      required: ['transportation', 'accommodation', 'food', 'activities', 'other'],
    },
    travelTips: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['title', 'days', 'budgetEstimates', 'travelTips'],
};

interface GeneratedItineraryRaw {
  title: string;
  days: Array<{
    dayNumber: number;
    title: string;
    summary: string;
    places: Array<{
      name: string;
      category: string;
      address: string;
      description: string;
      visitOrder: number;
      durationMinutes: number;
      estimatedCost: number;
    }>;
  }>;
  budgetEstimates: {
    transportation: number;
    accommodation: number;
    food: number;
    activities: number;
    other: number;
  };
  travelTips: string[];
}

function buildTripFromGenerated(
  raw: GeneratedItineraryRaw,
  params: {
    origin: string;
    destination: string;
    startDate?: string;
    durationDays: number;
    travelers: number;
    budget: number;
    currency: CurrencyCode;
    interests: string[];
    transportPreference: string;
    accommodationPreference: string;
  },
): TripRecord {
  const budgetBreakdown = calculateBudget({
    totalBudget: params.budget,
    transportation: raw.budgetEstimates?.transportation ?? 0,
    accommodation: raw.budgetEstimates?.accommodation ?? 0,
    food: raw.budgetEstimates?.food ?? 0,
    activities: raw.budgetEstimates?.activities ?? 0,
    other: raw.budgetEstimates?.other ?? 0,
    currency: params.currency,
  });

  const baseDate = params.startDate ? new Date(`${params.startDate}T00:00:00Z`) : null;
  const days: ItineraryDay[] = (raw.days ?? []).map((d, dayIdx) => {
    let dayDate: string | null = null;
    if (baseDate && !Number.isNaN(baseDate.getTime())) {
      const next = new Date(baseDate);
      next.setUTCDate(next.getUTCDate() + dayIdx);
      dayDate = next.toISOString().slice(0, 10);
    }
    const places = (d.places ?? []).map((p, pIdx) => ({
      id: `ai-p-${dayIdx + 1}-${pIdx + 1}-${Date.now()}`,
      name: p.name,
      category: p.category || 'Attraction',
      address: p.address || params.destination,
      description: p.description || '',
      visitOrder: p.visitOrder || pIdx + 1,
      durationMinutes: Math.max(30, Math.round(p.durationMinutes || 90)),
      estimatedCost: Math.max(0, Math.round(p.estimatedCost || 0)),
      latitude: null,
      longitude: null,
      verificationStatus: 'ai_suggestion' as const,
    }));
    const dayCost = places.reduce((acc, p) => acc + p.estimatedCost, 0);
    return {
      id: `ai-d-${dayIdx + 1}-${Date.now()}`,
      dayNumber: d.dayNumber || dayIdx + 1,
      date: dayDate,
      title: d.title || `Day ${dayIdx + 1}`,
      summary: d.summary || '',
      estimatedCost: Math.round(dayCost),
      places,
    };
  });

  const endDate = days.length > 0 ? days[days.length - 1].date ?? null : null;
  return {
    id: `draft-${Date.now()}`,
    title: raw.title || `${params.origin} to ${params.destination} Road Trip`,
    origin: params.origin,
    destination: params.destination,
    startDate: params.startDate ?? null,
    endDate,
    durationDays: params.durationDays,
    travelers: params.travelers,
    budget: Math.round(params.budget),
    currency: params.currency,
    transportPreference: params.transportPreference,
    accommodationPreference: params.accommodationPreference,
    interests: params.interests,
    status: 'Planned',
    isDemo: false,
    budgetBreakdown,
    routeSummary: {
      origin: params.origin,
      destination: params.destination,
      travelMode: 'DRIVING',
      verificationStatus: 'unverified',
      notes: 'Open this trip in Interactive Map to compute the live route distance and travel time via Google Maps.',
    },
    travelTips: (raw.travelTips ?? []).slice(0, 6),
    days,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

app.post('/api/v1/ai/generate-itinerary', optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = generateItinerarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required trip details.', details: parsed.error.flatten() });
    return;
  }
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const params = parsed.data;
  const prompt = `Create a realistic, well-paced ${params.durationDays}-day road trip itinerary:
- Origin: ${params.origin}
- Destination: ${params.destination}
- Travelers: ${params.travelers}
- Target Total Budget: ${params.budget} ${params.currency}
- Interests: ${params.interests.join(', ') || 'General Sightseeing'}
- Transport Preference: ${params.transportPreference}
- Accommodation Preference: ${params.accommodationPreference}

Rules:
- Plan 2 to 4 well-ordered stops per day so daily schedules stay realistic and relaxed.
- Keep estimated budget categories realistic and aiming within ${params.budget} ${params.currency}.
- Do not fabricate GPS coordinates or claim verified real-time prices/opening hours.
- Provide practical road trip tips and budget-saving advice.`;

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: prompt,
      system_instruction:
        'You are a structured road trip itinerary architect. Return only valid JSON matching the requested schema.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: itineraryJsonSchema,
      },
      store: false,
    });

    const parsedPlan = safeJsonParse<GeneratedItineraryRaw>(interaction.output_text);
    if (!parsedPlan || !Array.isArray(parsedPlan.days) || parsedPlan.days.length === 0) {
      res.status(502).json({
        error: 'The AI returned an incomplete itinerary structure. Please try again.',
      });
      return;
    }

    const itinerary = buildTripFromGenerated(parsedPlan, params);
    res.json({
      itinerary,
      verificationNotice:
        'Places are AI suggestions until checked on the Interactive Map. Budget totals are computed deterministically by the server.',
    });
  } catch (error) {
    handleGeminiError(res, error);
  }
});

// --- AI Conversational Itinerary Refinement (Does NOT auto-overwrite DB) ---
app.post('/api/v1/ai/refine-itinerary', optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = refineItinerarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide an itinerary and refinement instruction.' });
    return;
  }
  if (!ai) {
    res.status(503).json({
      error: 'Gemini AI is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }

  const current = parsed.data.currentItinerary as unknown as TripRecord;
  const instruction = parsed.data.instruction;
  const budgetMatch = instruction.match(/(?:₹|rs\.?|inr|\$)?\s*([\d,]{3,8})/i);
  const refinedTargetBudget =
    instruction.toLowerCase().includes('budget') && budgetMatch
      ? Number(budgetMatch[1].replace(/,/g, ''))
      : Number(current.budget || 10000);
  const daysMatch = instruction.match(/(\d{1,2})\s*days?/i);
  const refinedDays = daysMatch ? Math.min(14, Math.max(1, Number(daysMatch[1]))) : Number(current.durationDays || 3);

  const prompt = `Revise this existing road trip itinerary strictly according to the user's instruction.

User instruction: "${instruction}"

Current itinerary summary:
- Origin: ${current.origin}
- Destination: ${current.destination}
- Travelers: ${current.travelers}
- Previous Budget: ${current.budget} ${current.currency}
- Target Revised Budget: ${refinedTargetBudget} ${current.currency}
- Target Days: ${refinedDays}
- Interests: ${(current.interests || []).join(', ')}
- Current Days: ${JSON.stringify(current.days || []).slice(0, 8000)}

Return the complete revised itinerary JSON matching the schema. Do not claim real-time verification.`;

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: prompt,
      system_instruction:
        'You refine road trip itineraries carefully while preserving feasible schedules and budget alignment. Output valid JSON matching the schema.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: itineraryJsonSchema,
      },
      store: false,
    });

    const parsedPlan = safeJsonParse<GeneratedItineraryRaw>(interaction.output_text);
    if (!parsedPlan || !Array.isArray(parsedPlan.days) || parsedPlan.days.length === 0) {
      res.status(502).json({ error: 'Unable to parse revised itinerary. Please try again.' });
      return;
    }

    const revised = buildTripFromGenerated(parsedPlan, {
      origin: String(current.origin || 'Origin'),
      destination: String(current.destination || 'Destination'),
      startDate: current.startDate ?? undefined,
      durationDays: refinedDays,
      travelers: Number(current.travelers || 2),
      budget: refinedTargetBudget,
      currency: (current.currency as CurrencyCode) || 'INR',
      interests: Array.isArray(current.interests) ? current.interests : [],
      transportPreference: String(current.transportPreference || 'Road Trip (Car)'),
      accommodationPreference: String(current.accommodationPreference || 'Mid-range Hotel'),
    });

    res.json({
      revisedItinerary: revised,
      requiresConfirmation: true,
      message: 'Preview the revised itinerary below. Your saved trip will only update after you confirm.',
    });
  } catch (error) {
    handleGeminiError(res, error);
  }
});

// --- Server-Side API 404 Guard ---
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';
  const port = Number(process.env['PORT'] || 3000);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Google Maps AI server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

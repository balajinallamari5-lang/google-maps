import React, { useState } from 'react';
import { ArrowRight, Compass, MapPin, MessageSquare, Search, ShieldCheck, Wallet } from 'lucide-react';
import { DEMO_DESTINATIONS, HERO_IMAGE } from '../../data/demoData.ts';
import { formatCurrency } from '../../lib/budget.ts';
import type { AppPage } from '../../types/travel.ts';
import { VerificationLabel } from '../ui/VerificationLabel.tsx';

interface LandingPageProps {
  onNavigate: (page: AppPage) => void;
  onQuickPlan: (seed: { origin: string; destination: string; budget: number; durationDays: number }) => void;
  isAuthenticated: boolean;
  onSignIn: () => void;
}

const FEATURES = [
  {
    num: '01.',
    title: 'AI-Powered Travel Planning',
    description:
      'Enter plain-language road trip goals and receive structured day-by-day plans tailored to your pace, budget, and interests.',
  },
  {
    num: '02.',
    title: 'Intelligent Route Discovery',
    description:
      'Compute live driving and walking routes with distance and travel duration via the modern Google Maps Routes API.',
  },
  {
    num: '03.',
    title: 'Personalized Itineraries',
    description:
      'Organize stops into realistic daily schedules with visit order, duration estimates, and transparent verification labels.',
  },
  {
    num: '04.',
    title: 'Smart Budget Estimation',
    description:
      'Track transportation, accommodation, food, activities, and contingency expenses with exact server-side arithmetic.',
  },
  {
    num: '05.',
    title: 'Interactive Maps',
    description:
      'Inspect live map pins, place autocomplete suggestions, and destination details inside a clean responsive workspace.',
  },
  {
    num: '06.',
    title: 'Saved Trips and Favorites',
    description:
      'Persist trips, refined plans, favorites, and conversation history securely in PostgreSQL scoped to your account.',
  },
];

const STEPS = [
  { step: '1', title: 'Enter your travel requirements', detail: 'Origin, destination, duration, budget, and preferred travel themes.' },
  { step: '2', title: 'AI understands your preferences', detail: 'Extracts structured parameters and asks for missing essentials.' },
  { step: '3', title: 'Discover places & routes', detail: 'Searches real destinations and live routes via Google Maps tools.' },
  { step: '4', title: 'Generate your itinerary', detail: 'Builds a day-wise schedule with deterministic expense calculations.' },
  { step: '5', title: 'Save and refine conversationally', detail: 'Adjust budget or pace anytime and confirm before overwriting.' },
];

export function LandingPage({ onNavigate, onQuickPlan, isAuthenticated, onSignIn }: LandingPageProps) {
  const [origin, setOrigin] = useState('Nellore');
  const [destination, setDestination] = useState('Bengaluru');
  const [durationDays, setDurationDays] = useState(3);
  const [budget, setBudget] = useState(10000);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickPlan({
      origin: origin.trim() || 'Nellore',
      destination: destination.trim() || 'Bengaluru',
      durationDays: Math.max(1, Math.min(14, Number(durationDays) || 3)),
      budget: Math.max(500, Number(budget) || 10000),
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#0B192C] flex flex-col">
      {/* Top Bar Contract: 3 zones — Wordmark | 5 single-line links | 1 primary action */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-lg font-bold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0"
          >
            Google Maps AI
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('plan-trip')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Planner
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Assistant
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => (isAuthenticated ? onNavigate('dashboard') : onNavigate('plan-trip'))}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Start Planning
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative w-full min-h-[560px] flex items-center overflow-hidden bg-[#071222]">
        <img
          src={HERO_IMAGE}
          alt="Scenic winding coastal mountain highway at golden hour"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#071222]/90 via-[#071222]/55 to-[#071222]/40"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-20 w-full">
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-teal-200 tracking-wide">
              Plan Smarter · Explore Further · Travel Better
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.25rem,4.4vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-white text-balance">
              Explore the World with AI-Powered Travel Planning
            </h1>
            <p className="mt-5 text-base md:text-lg text-slate-200 max-w-2xl leading-relaxed">
              Your intelligent travel companion for discovering destinations, planning road trips, managing budgets, and creating personalized itineraries grounded in real Google Maps data.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('plan-trip')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Start Planning
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white border border-white/30 bg-white/10 hover:bg-white/20 backdrop-blur rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Compass className="w-4 h-4" />
                Explore Destinations
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-100 hover:text-white underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-4 h-4" />
                Ask AI Assistant
              </button>
            </div>
          </div>

          {/* Trip Quick Search Panel */}
          <form
            onSubmit={handleSubmit}
            className="mt-12 bg-white rounded-xl border border-slate-200 shadow-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-4 items-end"
          >
            <div>
              <label htmlFor="hero-origin" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Starting Location
              </label>
              <input
                id="hero-origin"
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="e.g. Nellore"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="hero-dest" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Destination
              </label>
              <input
                id="hero-dest"
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g. Bengaluru"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="hero-days" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Duration (Days)
              </label>
              <input
                id="hero-days"
                type="number"
                min={1}
                max={14}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0B192C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <div>
              <label htmlFor="hero-budget" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Budget (INR)
              </label>
              <input
                id="hero-budget"
                type="number"
                min={500}
                step={500}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0B192C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-[#132945] rounded-lg transition-colors whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              Build Itinerary
            </button>
          </form>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-7xl mx-auto px-6 py-20 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-8">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B192C]">
              One workspace for road trips, maps, and budgets
            </h2>
            <p className="mt-2.5 text-slate-600 leading-relaxed">
              Built to eliminate juggling separate apps for discovery, routing, cost tracking, and saved travel plans.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('architecture')}
            className="text-sm font-semibold text-[#0B5FFF] hover:underline whitespace-nowrap shrink-0"
          >
            View System Architecture
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10">
          {FEATURES.map((f) => (
            <div key={f.num} className="flex flex-col border-t border-slate-200 pt-5">
              <span className="font-mono text-xs font-medium text-teal-700 tabular-nums">{f.num}</span>
              <h3 className="mt-2 text-lg font-semibold text-[#0B192C]">{f.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Curated Destinations Showcase */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B192C]">
                Featured Road Trip Destinations
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Sample South India road trip spots — switch to Explore Places for live Google Maps search.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B5FFF] hover:underline whitespace-nowrap shrink-0"
            >
              Open Explore Places
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {DEMO_DESTINATIONS.slice(0, 6).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onNavigate('explore')}
                className="group text-left bg-[#F7F9FC] border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-slate-200 to-slate-100 relative">
                  {d.imageUrl ? (
                    <img
                      src={d.imageUrl}
                      alt={d.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <MapPin className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{d.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{d.region}</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-[#0B192C] group-hover:text-[#0B5FFF] transition-colors">
                    {d.name}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 flex-1">{d.description}</p>
                  <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between text-xs">
                    <VerificationLabel status={d.verificationStatus} />
                    <span className="font-mono text-slate-600 tabular-nums">
                      {d.estimatedEntryCost === 0 ? 'Free entry' : `Est. ${formatCurrency(d.estimatedEntryCost, 'INR')}`}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-6 py-20 w-full">
        <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B192C]">
          How It Works
        </h2>
        <div className="mt-10 grid grid-cols-1 md:grid-cols-5 gap-6">
          {STEPS.map((s) => (
            <div key={s.step} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
              <span className="font-mono text-sm font-semibold text-[#0B5FFF] tabular-nums">
                Step {s.step}
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-[#0B192C] leading-snug">{s.title}</h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{s.detail}</p>
            </div>
          ))}
        </div>

        {/* Bottom CTA Strip */}
        <div className="mt-16 bg-[#0B192C] rounded-xl p-8 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-white">
          <div className="max-w-xl">
            <h3 className="font-display text-2xl font-bold">Ready to plan your next road trip?</h3>
            <p className="mt-2 text-sm text-slate-300">
              Sign in with Google to persist trips, favorites, and AI conversations in PostgreSQL, or explore transparently in Demo Mode.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-400" />
                Ownership-scoped data
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-teal-400" />
                Deterministic budget math
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 text-sm font-semibold text-white border border-white/25 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap"
              >
                Sign In with Google
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-5 py-2.5 text-sm font-semibold text-[#0B192C] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div className="md:col-span-2">
            <p className="font-display text-base font-bold text-[#0B192C]">Google Maps AI</p>
            <p className="mt-2 text-slate-600 max-w-md leading-relaxed">
              An intelligent agent-based travel planning and road trip recommendation system built with React, TypeScript, Tailwind CSS, Express, Cloud SQL PostgreSQL, Firebase Authentication, Gemini API, and Google Maps Platform.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#0B192C]">Workspace</p>
            <ul className="mt-3 space-y-2 text-slate-600">
              <li><button type="button" onClick={() => onNavigate('plan-trip')} className="hover:text-[#0B5FFF]">Plan a Trip</button></li>
              <li><button type="button" onClick={() => onNavigate('assistant')} className="hover:text-[#0B5FFF]">AI Travel Assistant</button></li>
              <li><button type="button" onClick={() => onNavigate('map')} className="hover:text-[#0B5FFF]">Interactive Map</button></li>
              <li><button type="button" onClick={() => onNavigate('architecture')} className="hover:text-[#0B5FFF]">Architecture & API</button></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-[#0B192C]">Project Notes</p>
            <ul className="mt-3 space-y-2 text-slate-600">
              <li>Companion FastAPI + ADK source included in <span className="font-mono text-xs">/backend</span></li>
              <li>Contact: academic-project@example.com</li>
              <li>Subject to Google Maps Platform Terms</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-500">
          © 2026 Google Maps AI — Academic Capstone Project
        </div>
      </footer>
    </div>
  );
}

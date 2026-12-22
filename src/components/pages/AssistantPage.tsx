import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { ExternalLink, Loader2, LocateFixed, MapPin, Send } from 'lucide-react';
import { EXAMPLE_PROMPTS } from '../../data/demoData.ts';
import { authFetch, optionalAuthFetch } from '../../lib/firebase.ts';
import type {
  ChatConversation,
  ChatMessage,
  ExtractedRequirements,
} from '../../types/travel.ts';

interface AssistantPageProps {
  isAuthenticated: boolean;
  conversations: ChatConversation[];
  onRefreshConversations: () => void;
  onStartPlannerWith: (seed: {
    origin?: string;
    destination?: string;
    durationDays?: number;
    budget?: number;
  }) => void;
}

export function AssistantPage({
  isAuthenticated,
  conversations,
  onRefreshConversations,
  onStartPlannerWith,
}: AssistantPageProps) {
  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [latestRequirements, setLatestRequirements] = useState<ExtractedRequirements | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useMapsGrounding, setUseMapsGrounding] = useState(true);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loadingConv, setLoadingConv] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const loadConversation = async (id: string) => {
    setLoadingConv(true);
    setError(null);
    try {
      const res = await authFetch(`/api/v1/ai/conversations/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load chat.');
      setActiveConvId(id);
      setMessages(data.conversation.messages ?? []);
      setLatestRequirements(data.conversation.extractedRequirements ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversation.');
    } finally {
      setLoadingConv(false);
    }
  };

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setError(null);
      },
      () => {
        setError('Location permission denied. You can still chat by mentioning any city name.');
      },
    );
  };

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;
    setInput('');
    setError(null);

    const userMsg: ChatMessage = {
      id: `local-u-${Date.now()}`,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await optionalAuthFetch('/api/v1/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: content,
          conversationId: activeConvId,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          latitude: coords?.lat,
          longitude: coords?.lng,
          useMapsGrounding,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant failed to respond.');
      }

      if (data.conversationId) {
        setActiveConvId(data.conversationId);
        onRefreshConversations();
      }
      if (data.extractedRequirements) {
        setLatestRequirements(data.extractedRequirements);
      }

      const assistantMsg: ChatMessage = {
        id: `local-a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        extractedRequirements: data.extractedRequirements,
        places: data.places ?? [],
        verificationNote: data.verificationNote,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Travel Assistant.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[#0B192C]">
            AI Travel Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Powered by Gemini Interactions API with optional Google Maps grounding for live place citations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setUseMapsGrounding((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              useMapsGrounding
                ? 'bg-teal-50 text-teal-800 border-teal-200'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            Maps Grounding: {useMapsGrounding ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={requestLocation}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            {coords ? 'Location Active' : 'Share Location'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Conversation History & Extracted Requirements */}
        <div className="space-y-5">
          {latestRequirements && (latestRequirements.origin || latestRequirements.destination || latestRequirements.budget) && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0B192C]">Extracted Requirements</h2>
              <dl className="text-xs space-y-1.5 text-slate-600">
                {latestRequirements.origin && (
                  <div className="flex justify-between">
                    <dt>Origin</dt>
                    <dd className="font-semibold text-[#0B192C]">{latestRequirements.origin}</dd>
                  </div>
                )}
                {latestRequirements.destination && (
                  <div className="flex justify-between">
                    <dt>Destination</dt>
                    <dd className="font-semibold text-[#0B192C]">{latestRequirements.destination}</dd>
                  </div>
                )}
                {latestRequirements.durationDays && (
                  <div className="flex justify-between">
                    <dt>Duration</dt>
                    <dd className="font-mono font-semibold text-[#0B192C] tabular-nums">
                      {latestRequirements.durationDays} days
                    </dd>
                  </div>
                )}
                {latestRequirements.budget && (
                  <div className="flex justify-between">
                    <dt>Budget</dt>
                    <dd className="font-mono font-semibold text-[#0B192C] tabular-nums">
                      {latestRequirements.currency || 'INR'} {latestRequirements.budget.toLocaleString()}
                    </dd>
                  </div>
                )}
                {latestRequirements.interests && latestRequirements.interests.length > 0 && (
                  <div>
                    <dt className="mb-0.5">Interests</dt>
                    <dd className="font-medium text-[#0B192C]">
                      {latestRequirements.interests.join(' · ')}
                    </dd>
                  </div>
                )}
              </dl>
              {latestRequirements.origin && latestRequirements.destination && (
                <button
                  type="button"
                  onClick={() =>
                    onStartPlannerWith({
                      origin: latestRequirements.origin ?? undefined,
                      destination: latestRequirements.destination ?? undefined,
                      durationDays: latestRequirements.durationDays ?? undefined,
                      budget: latestRequirements.budget ?? undefined,
                    })
                  }
                  className="w-full py-2 text-xs font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] rounded-lg transition-colors"
                >
                  Open in Trip Planner
                </button>
              )}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#0B192C]">Chat History</h2>
              <button
                type="button"
                onClick={() => {
                  setActiveConvId(undefined);
                  setMessages([]);
                  setLatestRequirements(null);
                }}
                className="text-xs font-medium text-[#0B5FFF] hover:underline"
              >
                New Chat
              </button>
            </div>
            {!isAuthenticated ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Sign in with Google to save and resume your AI travel conversations in PostgreSQL.
              </p>
            ) : conversations.length === 0 ? (
              <p className="text-xs text-slate-500">Your saved chats will appear here.</p>
            ) : (
              <ul className="space-y-1.5">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => loadConversation(c.id)}
                      className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-colors truncate ${
                        activeConvId === c.id
                          ? 'bg-[#0B5FFF]/10 text-[#0B5FFF] font-semibold'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {c.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Main Chat Panel */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[600px]">
          <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[560px]">
            {loadingConv ? (
              <div className="py-12 flex items-center justify-center text-slate-500 gap-2 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="py-8 max-w-2xl">
                <h2 className="font-display text-lg font-semibold text-[#0B192C]">
                  Describe your next road trip in plain English
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Try one of these prompts or ask about places, routes, budgets, and itinerary changes.
                </p>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EXAMPLE_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendMessage(p)}
                      className="text-left p-3.5 text-xs text-slate-700 bg-[#F7F9FC] border border-slate-200 rounded-lg hover:border-[#0B5FFF] hover:text-[#0B192C] transition-colors leading-relaxed"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#0B192C] text-white'
                        : 'bg-[#F7F9FC] border border-slate-200 text-[#0B192C]'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      <div className="space-y-2 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:leading-relaxed [&_a]:text-[#0B5FFF] [&_a]:underline">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p>{m.content}</p>
                    )}

                    {/* Grounded Google Maps Citations */}
                    {m.places && m.places.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                        <p className="text-xs font-semibold text-teal-700 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          Grounded Google Maps Places
                        </p>
                        <div className="space-y-1.5">
                          {m.places.map((p) => (
                            <div key={p.url} className="text-xs">
                              <a
                                href={p.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#0B5FFF] hover:underline"
                              >
                                {p.name || 'View on Google Maps'}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                              {p.reviewSnippets && p.reviewSnippets[0] && (
                                <p className="text-slate-500 mt-0.5 line-clamp-2">
                                  &ldquo;{p.reviewSnippets[0]}&rdquo;
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {m.verificationNote && m.role === 'assistant' && (
                      <p className="mt-2.5 text-[11px] text-slate-500">{m.verificationNote}</p>
                    )}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-[#F7F9FC] border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-600 inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0B5FFF]" />
                  Thinking and checking geographical context...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="mx-6 mb-2 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-4 border-t border-slate-200 flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about destinations, road trip stops, budgets, or itinerary changes..."
              className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B5FFF]/20 focus:border-[#0B5FFF]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B5FFF] hover:bg-[#0848C7] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

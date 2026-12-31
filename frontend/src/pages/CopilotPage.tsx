import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import type { Tender } from '../types';
import { Button, Card, SectionLabel, StatusBadge } from '../components/ui/Primitives';

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  toolCalls?: string[];
  groundingNote?: string;
  matchedTenders?: Tender[];
}

const RESEARCH_PLAYBOOKS = [
  {
    title: 'Urgent Closing Radar',
    subtitle: 'Active bids closing within 7 days',
    prompt: 'Which tenders are closing this week?',
  },
  {
    title: 'TIDCO Strategic Comparison',
    subtitle: 'Compare industrial & feasibility RFPs',
    prompt: 'Compare TIDCO tenders in Tamil Nadu',
  },
  {
    title: 'CITIIS 2.0 Urban Programme',
    subtitle: 'Smart City & solid waste notices',
    prompt: 'Which Thanjavur tenders are funded under CITIIS 2.0?',
  },
  {
    title: 'Tamil Nadu Construction & Works',
    subtitle: 'Civil & infrastructure opportunities',
    prompt: 'Find construction tenders in Tamil Nadu',
  },
  {
    title: 'Zero-EMD Verification Audit',
    subtitle: 'Verify explicit ₹0 / exempt disclosures',
    prompt: 'Which tenders have no EMD?',
  },
];

export default function CopilotPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const focusedTenderId = searchParams.get('tenderId') ? Number(searchParams.get('tenderId')) : undefined;

  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loading]);

  const ask = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || loading) return;
    setTurns((prev) => [...prev, { role: 'user', content: q }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.aiChat(q, focusedTenderId);
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.answer,
          provider: res.provider,
          toolCalls: res.tool_calls_used,
          groundingNote: res.data_grounding_note,
          matchedTenders: res.matched_tenders,
        },
      ]);
    } catch (err: any) {
      setTurns((prev) => [
        ...prev,
        { role: 'assistant', content: `Query failed: ${err.message}`, provider: 'Error' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left Playbooks Rail */}
      <div className="lg:col-span-4 space-y-4">
        <div className="pb-3 border-b border-[#E3E0D7] dark:border-[#22252D]">
          <SectionLabel>Conversational Intelligence</SectionLabel>
          <h1 className="mt-1 font-editorial text-[26px] font-medium leading-tight text-[#141517] dark:text-[#F3F2EE]">
            Clrbid AI Copilot
          </h1>
          <p className="mt-1 text-xs text-[#5C5F66] dark:text-[#9A9EA8] leading-relaxed">
            A dedicated research workspace executing live SQL tool calls over verified official Indian tenders and
            uploaded NIT PDFs.
          </p>
        </div>

        <Card className="overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#E3E0D7] bg-[#FBFBF9] dark:border-[#22252D] dark:bg-[#14161B]">
            <SectionLabel>Research Playbooks</SectionLabel>
          </div>
          <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027]">
            {RESEARCH_PLAYBOOKS.map((pb) => (
              <button
                key={pb.title}
                onClick={() => ask(pb.prompt)}
                className="w-full px-4 py-3 text-left hover:bg-[#FBFBF9] dark:hover:bg-[#15181E] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#141517] group-hover:text-[#0F4C3A] dark:text-[#F3F2EE] dark:group-hover:text-emerald-400">
                  <span>{pb.title}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#888B93] opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="mt-0.5 text-[11px] text-[#888B93]">{pb.subtitle}</div>
              </button>
            ))}
          </div>
        </Card>

        <div className="rounded-md border border-[#C2DFD5] bg-[#EAF3F0]/60 p-3.5 text-[11px] text-[#0F4C3A] dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-200 flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Strict Zero-Hallucination Policy:</strong> Unavailable estimated values or EMD figures are explicitly
            reported as undisclosed — never guessed or treated as zero.
          </span>
        </div>
      </div>

      {/* Right Main Conversational Research Document */}
      <Card className="lg:col-span-8 flex flex-col min-h-[72vh] overflow-hidden">
        {focusedTenderId && (
          <div className="flex items-center justify-between px-5 py-2.5 bg-[#EAF3F0] border-b border-[#C2DFD5] text-xs text-[#0F4C3A] dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-200">
            <span>
              Focused on Tender Dossier <strong className="font-mono">#{focusedTenderId}</strong>
            </span>
            <button
              onClick={() => setSearchParams({})}
              className="underline text-[11px] cursor-pointer"
            >
              Switch to all tenders
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {turns.length === 0 ? (
            <div className="py-12 max-w-lg mx-auto text-center space-y-3">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-[#C2DFD5] bg-[#EAF3F0] text-[#0F4C3A]">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <h2 className="font-editorial text-xl font-medium text-[#141517] dark:text-[#F3F2EE]">
                Ask a procurement question across India
              </h2>
              <p className="text-xs text-[#5C5F66] dark:text-[#9A9EA8] leading-relaxed">
                Query closing deadlines, compare agency RFPs side-by-side, inspect eligibility clauses from uploaded NIT
                PDFs, or audit EMD disclosures. Choose a playbook on the left or type below.
              </p>
            </div>
          ) : (
            turns.map((turn, idx) => (
              <div key={idx} className={turn.role === 'user' ? 'border-l-2 border-[#0F4C3A] pl-4' : 'space-y-3'}>
                {turn.role === 'user' ? (
                  <div>
                    <SectionLabel>Query</SectionLabel>
                    <div className="mt-1 text-sm font-medium text-[#141517] dark:text-[#F3F2EE]">{turn.content}</div>
                  </div>
                ) : (
                  <div className="rounded-md border border-[#E3E0D7] bg-[#FBFBF9] p-4 space-y-3 dark:border-[#252830] dark:bg-[#14161B]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#888B93]">
                      <span>{turn.provider}</span>
                      {turn.groundingNote && <span>{turn.groundingNote}</span>}
                    </div>

                    {turn.toolCalls && turn.toolCalls.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {turn.toolCalls.map((tc, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1.5 rounded border border-[#E3E0D7] bg-white px-2 py-0.5 font-mono text-[10px] text-[#5C5F66] dark:border-[#262932] dark:bg-[#0E1014] dark:text-[#9A9EA8] max-w-full truncate"
                          >
                            <Terminal className="h-2.5 w-2.5 text-[#0F4C3A] dark:text-emerald-400 shrink-0" />
                            <span className="truncate">{tc}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="text-[13px] leading-relaxed text-[#141517] dark:text-[#E5E4DF] whitespace-pre-wrap">
                      {turn.content}
                    </div>

                    {turn.matchedTenders && turn.matchedTenders.length > 0 && (
                      <div className="pt-2 border-t border-[#E3E0D7] dark:border-[#22252D]">
                        <SectionLabel className="mb-2">Cited Source Records ({turn.matchedTenders.length})</SectionLabel>
                        <div className="divide-y divide-[#EFEDE7] dark:divide-[#1D2027] rounded-md border border-[#E3E0D7] bg-white dark:border-[#252830] dark:bg-[#111317]">
                          {turn.matchedTenders.slice(0, 6).map((t) => (
                            <button
                              key={t.id}
                              onClick={() => navigate(`/tenders/${t.id}`)}
                              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#FBFBF9] dark:hover:bg-[#16191F] cursor-pointer transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[11px] font-medium text-[#0F4C3A] dark:text-emerald-400">
                                    {t.tender_id}
                                  </span>
                                  <StatusBadge status={t.status} />
                                </div>
                                <div className="mt-0.5 text-xs font-medium text-[#141517] dark:text-[#F3F2EE] line-clamp-1">
                                  {t.title}
                                </div>
                                <div className="text-[11px] text-[#888B93] truncate">
                                  {t.organisation} · {t.state} · Closes {formatDate(t.closing_date)}
                                </div>
                              </div>
                              <ArrowUpRight className="h-3.5 w-3.5 text-[#888B93] shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex items-center gap-2 font-mono text-xs text-[#5C5F66]">
              <Sparkles className="h-3.5 w-3.5 animate-spin text-[#0F4C3A]" />
              <span>Executing SQL query against verified registry…</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="flex items-center gap-2 border-t border-[#E3E0D7] bg-[#FBFBF9] px-4 py-3 dark:border-[#22252D] dark:bg-[#14161B]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything — e.g. 'Compare TIDCO tenders' or 'Which tenders close this week?'"
            className="flex-1 h-9 rounded-md border border-[#E3E0D7] bg-white px-3 text-xs focus:border-[#0F4C3A] focus:outline-none dark:border-[#262932] dark:bg-[#111317]"
          />
          <Button type="submit" variant="primary" size="md" disabled={loading || !input.trim()}>
            <Send className="h-3.5 w-3.5" />
            Run Query
          </Button>
        </form>
      </Card>
    </div>
  );
}

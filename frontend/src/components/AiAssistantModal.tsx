import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bot, Send, ShieldCheck, Sparkles, Terminal, X } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import type { Tender } from '../types';
import { Button, StatusBadge } from './ui/Primitives';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  toolCalls?: string[];
  groundingNote?: string;
  matchedTenders?: Tender[];
}

interface AiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  contextTender?: { id: number; title: string } | null;
  onClearContext: () => void;
  onSelectTender: (tenderId: number) => void;
}

const SUGGESTIONS = [
  'Which tenders are closing this week?',
  'Compare TIDCO tenders in Tamil Nadu',
  'Which Thanjavur tenders are funded under CITIIS 2.0?',
  'Find construction tenders in Tamil Nadu',
  'Which tenders have no EMD?',
];

export function AiAssistantModal({
  open,
  onClose,
  contextTender,
  onClearContext,
  onSelectTender,
}: AiAssistantModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Ask me anything about retrieved Indian government tenders as of **31 Dec 2026**. I execute live SQL tool calls over verified portal records and uploaded NIT PDFs — never fabricating unavailable values.',
      provider: 'TenderScope SQL Tool-Calling Engine',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.aiChat(trimmed, contextTender?.id);
      setMessages((prev) => [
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
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Could not process request: ${err.message}`,
          provider: 'Error',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 flex h-[82vh] max-h-[720px] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0D1320]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">TenderScope AI Assistant</h2>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>SQL Tool-Calling &amp; PDF-Grounded · Zero Fabrication</span>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {contextTender && (
          <div className="flex items-center justify-between gap-2 border-b border-blue-200/70 bg-blue-50/70 px-5 py-2 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
            <span className="truncate">
              Focused on tender: <strong>{contextTender.title}</strong>
            </span>
            <button onClick={onClearContext} className="text-[11px] underline shrink-0 cursor-pointer">
              Search all tenders
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.map((m, idx) => (
            <div key={idx} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div
                className={
                  m.role === 'user'
                    ? 'max-w-[85%] rounded-2xl rounded-br-md bg-[#2563EB] px-4 py-2.5 text-xs text-white leading-relaxed'
                    : 'max-w-[92%] rounded-2xl rounded-bl-md border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200'
                }
              >
                {m.role === 'assistant' && (
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                    <Bot className="h-3 w-3 text-blue-500" />
                    <span>{m.provider}</span>
                  </div>
                )}

                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1">
                    {m.toolCalls.map((tc, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 max-w-full truncate"
                      >
                        <Terminal className="h-2.5 w-2.5 text-blue-500 shrink-0" />
                        <span className="truncate">{tc}</span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>

                {m.matchedTenders && m.matchedTenders.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Matching Retrieved Tenders
                    </div>
                    {m.matchedTenders.slice(0, 5).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          onSelectTender(t.id);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-left hover:border-blue-300 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-blue-700 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                              {t.tender_id}
                            </span>
                            <StatusBadge status={t.status} />
                          </div>
                          <div className="mt-1 text-xs font-medium text-slate-900 dark:text-white line-clamp-1">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {t.organisation} · {t.state} · Closes {formatDate(t.closing_date)}
                          </div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {m.groundingNote && (
                  <div className="mt-2 text-[10px] text-slate-400 italic">{m.groundingNote}</div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Sparkles className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>Executing grounded SQL query…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 px-5 py-2.5 dark:border-slate-800/80">
          {(contextTender
            ? ['Summarise this tender document', 'What documents are required to participate?', 'What is the EMD and estimated value?']
            : SUGGESTIONS
          ).map((s) => (
            <button
              key={s}
              onClick={() => sendMessage(s)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer transition-colors"
            >
              {s}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 px-4 py-3 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about deadlines, compare agencies, search CITIIS 2.0, or inspect EMD…"
            className="flex-1 h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-slate-700 dark:bg-slate-900"
          />
          <Button type="submit" variant="primary" size="sm" disabled={loading || !input.trim()}>
            <Send className="h-3.5 w-3.5" />
            Send
          </Button>
        </form>
      </div>
    </div>
  );
}

import {
  Sparkles,
  MessageCircle,
  X,
  Send,
  RotateCcw,
  ImageOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { formatPrice } from '../../lib/format';
import type {
  ChatMessage,
  ChatProductChip,
  ChatTurnResult,
  ConversationSummary,
} from '../../lib/types';

const SESSION_KEY = 'uc_ai_session_v1';
const OPEN_EVENT = 'urban-cart:open-assistant';

function getSessionId(): string {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = `s-${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

const STARTERS = [
  'I need headphones under $100 for gaming',
  'Gift ideas for a coffee lover?',
  'Compare the Kiro Pulse Watch 2 and Volt Active Watch X',
  'Is the Nexora Book Air 13 in stock?',
];

export default function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const [aiStatus, setAiStatus] = useState<'unknown' | 'on' | 'off'>('unknown');
  const bodyRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    const onOpenEvent = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_EVENT, onOpenEvent);
  }, []);

  useEffect(() => {
    if (!open || startedRef.current) return;
    startedRef.current = true;

    const init = async () => {
      try {
        const status = await api<{ aiEnabled: boolean; model: string | null }>('/ai/status');
        setAiStatus(status.aiEnabled ? 'on' : 'off');
        setDegraded(!status.aiEnabled);
      } catch {
        setAiStatus('off');
      }

      try {
        const conversations = await api<ConversationSummary[]>(
          `/ai/conversations?sessionId=${encodeURIComponent(getSessionId())}&limit=1`,
        );
        if (conversations.length === 0) return;
        const latest = conversations[0];
        const history = await api<
          { role: 'user' | 'assistant'; content: string; productIds: string[] }[]
        >(`/ai/conversations/${latest.id}?sessionId=${encodeURIComponent(getSessionId())}`);
        setConversationId(latest.id);
        setMessages(
          history.map((m, i) => ({
            id: `h-${i}`,
            role: m.role,
            content: m.content,
          })),
        );
      } catch {
        /* no history — fine */
      }
    };
    void init();
  }, [open]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending, open]);

  const send = useCallback(
    async (text?: string) => {
      const message = (text ?? input).trim();
      if (!message || sending) return;

      setMessages((current) => [
        ...current,
        { id: `u-${Date.now()}`, role: 'user', content: message },
      ]);
      setInput('');
      setSending(true);
      const liveId = `a-${Date.now()}`;
      const appendLive = (content: string, products?: ChatProductChip[]) =>
        setMessages((current) => [
          ...current,
          { id: liveId, role: 'assistant', content, products },
        ]);
      const patchLive = (updater: (m: ChatMessage) => ChatMessage) =>
        setMessages((current) => current.map((m) => (m.id === liveId ? updater(m) : m)));

      try {
        if (aiStatus === 'on') {
          // Streamed turn: render each generated chunk as it arrives so the
          // first words appear long before the model finishes the answer.
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          const { data: session } = await supabase.auth.getSession();
          if (session?.session?.access_token) headers.Authorization = `Bearer ${session.session.access_token}`;
          const apiBase = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
          const response = await fetch(`${apiBase}/api/ai/chat/stream`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              message,
              conversationId: conversationId ?? undefined,
              sessionId: getSessionId(),
            }),
          });
          if (!response.ok || !response.body) throw new Error('stream unavailable');
          appendLive('');
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let streamed = false;
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split('\n\n');
            buffer = events.pop() ?? '';
            for (const event of events) {
              const line = event.split('\n').find((l) => l.startsWith('data:'));
              if (!line) continue;
              const payload = JSON.parse(line.slice(5).trim()) as {
                type: 'delta' | 'done' | 'error';
                text?: string;
                reply?: string;
                conversationId?: string;
                products?: ChatProductChip[];
                mode?: ChatTurnResult['mode'];
                message?: string;
              };
              if (payload.type === 'delta' && payload.text) {
                streamed = true;
                patchLive((m) => ({ ...m, content: m.content + payload.text }));
              } else if (payload.type === 'done') {
                patchLive((m) => ({
                  ...m,
                  content: payload.reply && payload.reply.length > 0 ? payload.reply : m.content,
                  products: payload.products,
                }));
                if (payload.conversationId) setConversationId(payload.conversationId);
                setDegraded(payload.mode !== 'ai');
              } else if (payload.type === 'error') {
                throw new Error(payload.message ?? 'Stream failed.');
              }
            }
          }
          if (!streamed) {
            // Stream closed without text (e.g. immediate fallback reply): the
            // done event still patched the bubble above.
          }
          return;
        }

        const result = await api<ChatTurnResult>('/ai/chat', {
          method: 'POST',
          body: {
            message,
            conversationId: conversationId ?? undefined,
            sessionId: getSessionId(),
          },
        });
        setConversationId(result.conversationId);
        setDegraded(result.mode !== 'ai');
        appendLive(result.reply, result.products);
      } catch (err) {
        setMessages((current) => [
          ...current.filter((m) => m.id !== liveId),
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content:
              err instanceof Error
                ? err.message
                : 'Sorry — the assistant is unavailable right now.',
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [input, sending, conversationId, aiStatus],
  );

  const newChat = () => {
    setConversationId(null);
    setMessages([]);
  };

  return (
    <>
      {!open && (
        <button className="assistant-fab" onClick={() => setOpen(true)} aria-label="Open AI shopping assistant">
          <Sparkles size={18} />
          Ask Aria
          <span className="pulse-dot" aria-label={aiStatus === 'on' ? 'Assistant online' : 'Assistant status unknown'} />
        </button>
      )}

      {open && (
        <section className="assistant-panel" aria-label="AI shopping assistant">
          <div className="assistant-head">
            <span className="assistant-ava">
              <Sparkles size={18} />
            </span>
            <span className="assistant-title">
              <strong>Aria — AI shopping assistant</strong>
              <small>
                {aiStatus === 'on'
                  ? `Online · ${'grounded in live catalog data'}`
                  : 'Keyword mode — AI not configured'}
              </small>
            </span>
            <span className="head-actions">
              <button className="icon-btn" onClick={newChat} aria-label="Start a new chat" title="New chat">
                <RotateCcw size={16} />
              </button>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close assistant">
                <X size={18} />
              </button>
            </span>
          </div>

          {degraded && aiStatus === 'off' && (
            <div className="assistant-banner">
              The full AI assistant needs a Gemini API key on the server (GEMINI_API_KEY in .env).
              Until then I answer with keyword search results.
            </div>
          )}

          <div className="assistant-body" ref={bodyRef}>
            {messages.length === 0 && (
              <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem' }}>
                <MessageCircle size={28} style={{ color: 'var(--text-faint)', marginBottom: 10 }} />
                <p className="small" style={{ margin: 0 }}>
                  Hi, I am <strong>Aria</strong>. Ask me for recommendations, comparisons or
                  availability — I only recommend products that are actually in the catalog.
                </p>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id}>
                <div className={`chat-bubble ${msg.role}`}>{msg.content}</div>
                {msg.products && msg.products.length > 0 && (
                  <div className="chat-products">
                    {msg.products.map((p) => (
                      <ChatProduct key={p.id} product={p} />
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="typing-dots" aria-label="Assistant is typing">
                <span />
                <span />
                <span />
              </div>
            )}

            {sending && (
              <p className="small" style={{ margin: 0, color: 'var(--text-faint)' }}>
                Aria is typing…
              </p>
            )}
          </div>

          {messages.length === 0 && (
            <div className="chat-starters" aria-label="Suggested questions">
              {STARTERS.map((starter) => (
                <button key={starter} className="starter-chip" onClick={() => void send(starter)}>
                  {starter}
                </button>
              ))}
            </div>
          )}

          <form
            className="assistant-input"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about products, budgets, availability…"
              maxLength={2000}
              aria-label="Message the assistant"
            />
            <button className="send-btn" type="submit" disabled={sending || input.trim().length === 0} aria-label="Send">
              <Send size={17} />
            </button>
          </form>
        </section>
      )}
    </>
  );
}

function ChatProduct({ product }: { product: ChatProductChip }) {
  return (
    <Link to={`/product/${product.slug}`} className="chat-product">
      {product.imageUrl ? (
        <img src={product.imageUrl} alt={product.name} width="52" height="52" loading="lazy" />
      ) : (
        <span className="img-fallback">
          <ImageOff size={16} />
        </span>
      )}
      <span className="cp-info">
        <span className="cp-name">{product.name}</span>
        <span className="cp-meta">
          {product.inStock ? (
            <span className="badge badge-stock-in">In stock</span>
          ) : (
            <span className="badge badge-stock-out">Out</span>
          )}
          <span>★ {product.rating.toFixed(1)}</span>
          <span className="muted">{product.reviewCount} reviews</span>
        </span>
      </span>
      <span className="cp-price">{formatPrice(product.price)}</span>
    </Link>
  );
}

/** Open the assistant from anywhere (e.g. the homepage promo card). */
export function openAssistant(): void {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT));
}

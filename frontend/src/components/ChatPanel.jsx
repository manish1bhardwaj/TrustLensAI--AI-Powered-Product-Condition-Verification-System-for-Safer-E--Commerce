import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Sparkles } from 'lucide-react'
import { api } from '../lib/api'

const SUGGESTIONS = ['Is this price fair?', 'Will the damage affect daily use?', 'Are the photos genuine?', 'What about the battery?']

function AgentAvatar({ size = 'h-7 w-7' }) {
    return (
        <span className={`flex ${size} flex-none items-center justify-center rounded-lg bg-gradient-to-br from-brand-300 to-cyan-500 text-ink-950`}>
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
        </span>
    )
}

// Copilot grounded in one inspection report.
export default function ChatPanel({ endpoint, auth = true }) {
    const [messages, setMessages] = useState([])
    const [input, setInput] = useState('')
    const [busy, setBusy] = useState(false)
    const listRef = useRef(null)

    useEffect(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
    }, [messages, busy])

    const ask = async (question) => {
        const q = question.trim()
        if (q.length < 2 || busy) return
        setMessages((m) => [...m, { role: 'user', text: q }])
        setInput('')
        setBusy(true)
        try {
            const res = await api(endpoint, { method: 'POST', body: { question: q }, auth })
            setMessages((m) => [...m, { role: 'assistant', text: res.answer, source: res.source }])
        } catch (err) {
            setMessages((m) => [...m, { role: 'assistant', text: err.message, error: true }])
        } finally {
            setBusy(false)
        }
    }

    return (
        <section className="card relative flex flex-col overflow-hidden" aria-labelledby="chat-title">
            <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-300/60 to-transparent" aria-hidden />
            <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
                <AgentAvatar size="h-8 w-8" />
                <div>
                    <h2 id="chat-title" className="text-sm font-semibold text-zinc-50">
                        Ask the agent
                    </h2>
                    <p className="text-xs text-zinc-500">Answers come only from this inspection.</p>
                </div>
            </div>

            <div ref={listRef} className="max-h-96 min-h-[120px] space-y-4 overflow-y-auto px-5 py-4" aria-live="polite">
                {messages.length === 0 && (
                    <div>
                        <p className="text-sm text-zinc-400">Try one of these:</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {SUGGESTIONS.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => ask(s)}
                                    className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 transition hover:border-brand-400/50 hover:text-brand-200"
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                {messages.map((m, i) =>
                    m.role === 'user' ? (
                        <div key={i} className="flex justify-end">
                            <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-400 px-3.5 py-2 text-sm text-ink-950">{m.text}</div>
                        </div>
                    ) : (
                        <div key={i} className="flex animate-fade-up gap-2.5">
                            <AgentAvatar />
                            <div
                                className={`max-w-[85%] rounded-2xl rounded-tl-md px-3.5 py-2 text-sm leading-relaxed ${
                                    m.error ? 'bg-rose-400/10 text-rose-200' : 'bg-white/[0.05] text-zinc-200'
                                }`}
                            >
                                {m.text}
                            </div>
                        </div>
                    ),
                )}
                {busy && (
                    <div className="flex gap-2.5" role="status">
                        <AgentAvatar />
                        <div className="flex items-center gap-1 rounded-2xl rounded-tl-md bg-white/[0.05] px-3.5 py-3" aria-label="Thinking">
                            {[0, 150, 300].map((d) => (
                                <span key={d} className="h-1.5 w-1.5 animate-blink rounded-full bg-brand-300" style={{ animationDelay: `${d}ms` }} />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <form
                className="border-t border-white/[0.06] p-3"
                onSubmit={(e) => {
                    e.preventDefault()
                    ask(input)
                }}
            >
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-950/60 p-1.5 pl-3 focus-within:border-brand-400/50 focus-within:ring-2 focus-within:ring-brand-400/15">
                    <label htmlFor="chat-input" className="sr-only">
                        Your question
                    </label>
                    <input
                        id="chat-input"
                        className="min-w-0 flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                        placeholder="Ask about condition, price, photos…"
                        value={input}
                        maxLength={500}
                        onChange={(e) => setInput(e.target.value)}
                    />
                    <button type="submit" className="btn-primary h-8 w-8 rounded-lg p-0" disabled={busy || input.trim().length < 2} aria-label="Send">
                        <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
                    </button>
                </div>
            </form>
        </section>
    )
}

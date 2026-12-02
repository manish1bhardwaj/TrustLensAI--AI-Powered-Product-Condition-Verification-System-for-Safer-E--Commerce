import { useEffect, useRef, useState } from 'react'
import { MessageSquare, Send } from 'lucide-react'
import { api } from '../lib/api'

const SUGGESTIONS = ['Is this price fair?', 'Will the damage affect daily use?', 'Are the photos genuine?', 'What about the battery?']

export default function ChatPanel({ endpoint, auth = true }) {
    const [messages, setMessages] = useState([])
    const [input, setInput] = useState('')
    const [busy, setBusy] = useState(false)
    const listRef = useRef(null)

    useEffect(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
    }, [messages])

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
        <section className="card flex flex-col p-5" aria-labelledby="chat-title">
            <h2 id="chat-title" className="section-title flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-brand-700" aria-hidden /> Ask about this device
            </h2>
            <p className="text-sm text-slate-500">Answers come only from this inspection report.</p>

            <div ref={listRef} className="mt-4 max-h-80 space-y-3 overflow-y-auto" aria-live="polite">
                {messages.length === 0 && (
                    <div className="flex flex-wrap gap-2">
                        {SUGGESTIONS.map((s) => (
                            <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:border-brand-600 hover:text-brand-700">
                                {s}
                            </button>
                        ))}
                    </div>
                )}
                {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                                m.role === 'user' ? 'bg-brand-700 text-white' : m.error ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-800'
                            }`}
                        >
                            {m.text}
                        </div>
                    </div>
                ))}
                {busy && <div className="text-sm text-slate-400">Thinking…</div>}
            </div>

            <form
                className="mt-4 flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault()
                    ask(input)
                }}
            >
                <label htmlFor="chat-input" className="sr-only">
                    Your question
                </label>
                <input id="chat-input" className="input" placeholder="Ask a question…" value={input} maxLength={500} onChange={(e) => setInput(e.target.value)} />
                <button type="submit" className="btn-primary px-3" disabled={busy || input.trim().length < 2} aria-label="Send">
                    <Send className="h-4 w-4" />
                </button>
            </form>
        </section>
    )
}

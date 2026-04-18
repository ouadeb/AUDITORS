import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { PaperPlaneTilt, Robot, User } from "@phosphor-icons/react";

const SESSION_KEY = "syscohada_chat_session";
const getSession = () => {
  let s = localStorage.getItem(SESSION_KEY);
  if (!s) { s = crypto.randomUUID(); localStorage.setItem(SESSION_KEY, s); }
  return s;
};

const SUGGESTIONS = [
  "Comment enregistrer un achat de marchandises avec TVA ?",
  "Quelle écriture passer pour l'amortissement d'un véhicule ?",
  "Explique-moi la différence entre classe 6 et classe 8.",
  "Comment comptabiliser les salaires et charges sociales ?",
];

export default function Assistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const sessionId = useRef(getSession());
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get(`/assistant/history/${sessionId.current}`)
      .then((r) => setMessages(r.data));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setInput("");
    setMessages((m) => [...m, { id: Math.random().toString(), role: "user", content: msg, created_at: new Date().toISOString() }]);
    setBusy(true);
    try {
      const r = await api.post("/assistant/chat", { session_id: sessionId.current, message: msg });
      setMessages((m) => [...m, r.data]);
    } catch (err) {
      setMessages((m) => [...m, { id: Math.random().toString(), role: "assistant", content: "Erreur : " + (err.response?.data?.detail || "impossible de joindre l'assistant"), created_at: new Date().toISOString() }]);
    } finally { setBusy(false); }
  };

  return (
    <div className="fade-in h-screen flex flex-col">
      <header className="glass-header">
        <div className="p-6 md:p-8 flex items-center gap-3">
          <Robot size={28} weight="duotone" className="text-[#0A2540]" />
          <div>
            <div className="micro-label">Claude Sonnet 4.5</div>
            <h1 className="font-heading text-2xl md:text-3xl font-medium mt-1 tracking-tight">Assistant SYSCOHADA</h1>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-3xl mx-auto space-y-4" data-testid="chat-messages">
          {messages.length === 0 && (
            <div className="fade-in">
              <div className="flat-card p-8 text-center">
                <Robot size={48} weight="duotone" className="mx-auto text-[#0A2540]" />
                <h3 className="font-heading text-xl font-medium mt-4">Posez votre question sur le SYSCOHADA</h3>
                <p className="text-sm text-zinc-600 mt-2">Obtenez des réponses précises avec exemples d'écritures comptables.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-6">
                {SUGGESTIONS.map((s, i) => (
                  <button key={i} onClick={() => send(s)}
                    className="text-left p-4 border border-zinc-200 text-sm hover:border-[#0A2540] transition-colors"
                    data-testid={`suggestion-${i}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === "user" ? "justify-end" : ""}`} data-testid={`chat-msg-${m.role}`}>
              {m.role === "assistant" && (
                <div className="w-8 h-8 bg-[#0A2540] flex items-center justify-center flex-shrink-0">
                  <Robot size={16} weight="duotone" className="text-white" />
                </div>
              )}
              <div className={`chat-bubble ${m.role}`}>{m.content}</div>
              {m.role === "user" && (
                <div className="w-8 h-8 bg-zinc-200 flex items-center justify-center flex-shrink-0">
                  <User size={16} weight="duotone" />
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className="flex gap-3" data-testid="chat-typing">
              <div className="w-8 h-8 bg-[#0A2540] flex items-center justify-center flex-shrink-0">
                <Robot size={16} weight="duotone" className="text-white" />
              </div>
              <div className="chat-bubble assistant flex gap-1 items-center">
                <Dot /><Dot delay="0.15s" /><Dot delay="0.3s" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-zinc-200 p-4 md:p-6 bg-white">
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="max-w-3xl mx-auto flex gap-3">
          <input
            className="input-flat flex-1"
            placeholder="Votre question sur le SYSCOHADA…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            data-testid="chat-input"
          />
          <button type="submit" disabled={busy || !input.trim()} className="btn-primary" data-testid="chat-send-button">
            <PaperPlaneTilt size={16} weight="bold" />
            <span className="hidden md:inline">Envoyer</span>
          </button>
        </form>
      </div>
    </div>
  );
}

const Dot = ({ delay = "0s" }) => (
  <span className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce" style={{ animationDelay: delay }} />
);

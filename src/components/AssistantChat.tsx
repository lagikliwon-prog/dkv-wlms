import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bot, Send, Sparkles, User } from "lucide-react";
import { useStore } from "../lib/store";
import { assistantReply, chatId, suggestionsFor, welcomeMessage, type ChatMessage } from "../lib/assistant";

/* render **tebal** dan *miring* sederhana */
function rich(line: string, key: number): ReactNode {
  if (line === "") return <div key={key} className="h-2" />;
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span key={key}>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**") && p.length > 4) {
          return (
            <strong key={i} className="font-extrabold text-ink">
              {p.slice(2, -2)}
            </strong>
          );
        }
        const italic = p.split(/(\*[^*]+\*)/g);
        return (
          <span key={i}>
            {italic.map((seg, j) =>
              seg.startsWith("*") && seg.endsWith("*") && seg.length > 2 ? (
                <em key={j} className="font-semibold not-italic underline decoration-flame/50 underline-offset-2">
                  {seg.slice(1, -1)}
                </em>
              ) : (
                <span key={j}>{seg}</span>
              )
            )}
          </span>
        );
      })}
    </span>
  );
}

function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function AssistantChat() {
  const { db, user } = useStore();
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    user ? [{ id: chatId(), role: "assistant", text: welcomeMessage(user), time: nowTime() }] : []
  );
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef(0);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, typing]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const send = (text: string) => {
    const q = text.trim();
    if (!q || typing || !user) return;
    setInput("");
    setMessages((m) => [...m, { id: chatId(), role: "user", text: q, time: nowTime() }]);
    setTyping(true);
    timerRef.current = window.setTimeout(() => {
      const reply = assistantReply(q, db, user);
      setMessages((m) => [...m, { id: chatId(), role: "assistant", text: reply, time: nowTime() }]);
      setTyping(false);
    }, 480);
  };

  const suggestions = user ? suggestionsFor(user.role) : [];

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-card">
      {/* header */}
      <header className="flex items-center gap-3 border-b border-line bg-night px-4 py-3 text-cream">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-flame to-[#c7431f] shadow-[0_6px_16px_-8px_rgb(228_87_46/0.9)]">
          <Bot size={18} strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-extrabold leading-tight">Asisten AI DKV</p>
          <p className="text-[9px] font-semibold text-cream/55">Membaca data bengkel secara langsung · mode lokal (offline)</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[8.5px] font-black uppercase tracking-widest text-emerald-300">
          <span className="h-1.5 w-1.5 anim-pulse-dot rounded-full bg-emerald-400" /> Live data
        </span>
      </header>

      {/* percakapan */}
      <div className="scrollbar-thin flex h-[46vh] min-h-[300px] flex-col gap-3 overflow-y-auto px-4 py-4">
        {messages.map((m) => (
          <div key={m.id} className={`flex items-start gap-2.5 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                m.role === "user" ? "bg-night text-cream" : "bg-flame-soft text-flame-deep"
              }`}
            >
              {m.role === "user" ? <User size={14} /> : <Bot size={14} />}
            </span>
            <div
              className={`max-w-[min(86%,560px)] rounded-2xl px-3.5 py-2.5 text-[11.5px] leading-relaxed shadow-card ${
                m.role === "user" ? "rounded-tr-sm bg-night text-cream" : "rounded-tl-sm border border-line bg-card text-ink"
              }`}
            >
              {m.text.split("\n").map((line, i) =>
                line === "" ? (
                  <div key={i} className="h-2" />
                ) : (
                  <p key={i} className={line.startsWith("• ") ? "pl-1" : ""}>
                    {rich(line, i)}
                  </p>
                )
              )}
              <p className={`mt-1.5 text-right font-mono text-[8px] ${m.role === "user" ? "text-cream/45" : "text-ink-soft/70"}`}>{m.time}</p>
            </div>
          </div>
        ))}

        {typing && (
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-flame-soft text-flame-deep">
              <Bot size={14} />
            </span>
            <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-line bg-card px-4 py-3">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-soft"
                  style={{ animationDelay: `${i * 120}ms`, animationDuration: "900ms" }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* saran pertanyaan */}
      <div className="scrollbar-thin flex gap-1.5 overflow-x-auto border-t border-line bg-card px-4 py-2.5">
        <span className="flex shrink-0 items-center gap-1 pr-1 text-[8.5px] font-black uppercase tracking-widest text-ink-soft">
          <Sparkles size={11} className="text-amber" /> Tanya
        </span>
        {suggestions.map((sg) => (
          <button
            key={sg}
            onClick={() => send(sg)}
            disabled={typing}
            className="shrink-0 rounded-full border border-line bg-panel px-3 py-1.5 text-[9.5px] font-bold text-ink-soft transition hover:border-flame hover:text-flame-deep disabled:opacity-50"
          >
            {sg}
          </button>
        ))}
      </div>

      {/* input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-center gap-2 border-t border-line bg-panel px-4 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tanyakan data bengkel… mis. berapa aset yang rusak?"
          aria-label="Pertanyaan untuk asisten AI"
          className="h-10 flex-1 rounded-2xl border border-line bg-card px-4 text-[12px] outline-none transition focus:border-flame focus:ring-2 focus:ring-flame/20"
        />
        <button
          type="submit"
          disabled={!input.trim() || typing}
          aria-label="Kirim pertanyaan"
          className="flex h-10 w-10 items-center justify-center rounded-2xl bg-flame text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send size={16} strokeWidth={2.4} />
        </button>
      </form>
    </div>
  );
}

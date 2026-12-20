import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Mic, SendHorizontal, Volume2, VolumeX, X } from "lucide-react";
import { api } from "../../api";
import { cn } from "@/lib/utils";
import Mascot from "./Mascot";

const LANGS = {
  en: { label: "EN", speech: "en-IN", greeting: "Hi, I'm Noto! Ask me about your spending, bills, budgets or goals, in English, हिंदी or मराठी." },
  hi: { label: "हिं", speech: "hi-IN", greeting: "नमस्ते, मैं नोटो हूँ! अपने खर्च, बिल, बजट या लक्ष्य के बारे में पूछिए, हिंदी, मराठी या English में।" },
  mr: { label: "मरा", speech: "mr-IN", greeting: "नमस्कार, मी नोटो आहे! तुमचा खर्च, बिल, बजेट किंवा ध्येय याबद्दल विचारा, मराठी, हिंदी किंवा English मध्ये." },
};

const CHIPS = {
  spend: { en: "Why did my spending go up?", hi: "मेरा खर्च क्यों बढ़ा?", mr: "माझा खर्च का वाढला?" },
  afford: { en: "Can I afford ₹5,000 this month?", hi: "क्या मैं इस महीने ₹5,000 खर्च कर सकता हूँ?", mr: "मी या महिन्यात ₹5,000 खर्च करू शकतो का?" },
  bills: { en: "What bills are due this week?", hi: "इस हफ्ते कौन से बिल आने हैं?", mr: "या आठवड्यात कोणती बिले आहेत?" },
  goal: { en: "If I save ₹3,000 a month, when do I reach my goal?", hi: "अगर मैं हर महीने ₹3,000 बचाऊँ तो लक्ष्य कब पूरा होगा?", mr: "दरमहा ₹3,000 वाचवले तर ध्येय कधी पूर्ण होईल?" },
  budget: { en: "Which budget is closest to its limit?", hi: "कौन सा बजट सीमा के सबसे करीब है?", mr: "कोणते बजेट मर्यादेच्या सर्वात जवळ आहे?" },
  top: { en: "Where did most of my money go this month?", hi: "इस महीने सबसे ज्यादा पैसा कहाँ गया?", mr: "या महिन्यात सर्वात जास्त पैसे कुठे गेले?" },
};
const PAGE_CHIPS = {
  "/": ["spend", "afford", "bills", "goal"],
  "/transactions": ["top", "spend", "afford"],
  "/budgets": ["budget", "afford", "spend"],
  "/bills": ["bills", "afford", "spend"],
  "/goals": ["goal", "afford", "bills"],
};

// Before login Noto can't see anyone's money, so it answers a few fixed questions about the app.
const GUEST = {
  what: {
    q: { en: "What can Noto do?", hi: "नोटो क्या कर सकता है?", mr: "नोटो काय करू शकतो?" },
    a: {
      en: "After you log in, I can explain why your spending changed, tell you if you can afford something, list bills due soon, show which budget is close to its limit and when you'll reach a savings goal.",
      hi: "लॉगिन के बाद मैं बता सकता हूँ कि खर्च क्यों बदला, कोई चीज़ खरीदना ठीक रहेगा या नहीं, कौन से बिल आने वाले हैं, कौन सा बजट सीमा के पास है और बचत लक्ष्य कब पूरा होगा।",
      mr: "लॉगिन केल्यानंतर मी सांगू शकतो की खर्च का बदलला, एखादी गोष्ट परवडेल का, कोणती बिले येणार आहेत, कोणते बजेट मर्यादेजवळ आहे आणि बचतीचे ध्येय कधी पूर्ण होईल.",
    },
  },
  signup: {
    q: { en: "How do I sign up?", hi: "साइन अप कैसे करूँ?", mr: "साइन अप कसे करायचे?" },
    a: {
      en: "Choose Register, pick a username and a password of at least 8 characters, and you're in. You'll then get a recovery code. Save it somewhere safe.",
      hi: "Register चुनें, एक यूज़रनेम और कम से कम 8 अक्षरों का पासवर्ड रखें, बस। फिर आपको एक रिकवरी कोड मिलेगा, उसे सुरक्षित रखें।",
      mr: "Register निवडा, युजरनेम आणि किमान 8 अक्षरांचा पासवर्ड ठेवा, झाले. नंतर तुम्हाला रिकव्हरी कोड मिळेल, तो सुरक्षित ठेवा.",
    },
  },
  forgot: {
    q: { en: "I forgot my password", hi: "मैं पासवर्ड भूल गया", mr: "मी पासवर्ड विसरलो" },
    a: {
      en: "Tap Forgot password on the login form. Enter your username, the recovery code you saved when you registered, and a new password.",
      hi: "लॉगिन फ़ॉर्म पर Forgot password दबाएँ। अपना यूज़रनेम, रजिस्टर करते समय सेव किया रिकवरी कोड और नया पासवर्ड डालें।",
      mr: "लॉगिन फॉर्मवर Forgot password दाबा. तुमचे युजरनेम, नोंदणीच्या वेळी जतन केलेला रिकव्हरी कोड आणि नवीन पासवर्ड टाका.",
    },
  },
  safe: {
    q: { en: "Is my data private?", hi: "क्या मेरा डेटा निजी है?", mr: "माझा डेटा खाजगी आहे का?" },
    a: {
      en: "Each account only sees its own transactions. Noto only reads your numbers to answer your questions and never changes them.",
      hi: "हर अकाउंट सिर्फ़ अपने लेन-देन देखता है। नोटो आपके सवालों का जवाब देने के लिए ही आँकड़े पढ़ता है और उन्हें बदलता नहीं।",
      mr: "प्रत्येक खाते फक्त स्वतःचे व्यवहार पाहते. नोटो फक्त तुमच्या प्रश्नांना उत्तर देण्यासाठी आकडे वाचतो आणि ते बदलत नाही.",
    },
  },
};
const GUEST_KEYS = ["what", "signup", "forgot", "safe"];
const GUEST_FALLBACK = {
  en: "I can answer questions about your own money once you log in. For now, try one of the questions below.",
  hi: "लॉगिन करने के बाद मैं आपके पैसों के बारे में जवाब दे सकूँगा। अभी नीचे के सवालों में से कोई चुनें।",
  mr: "लॉगिन केल्यानंतर मी तुमच्या पैशांबद्दल उत्तर देऊ शकेन. सध्या खालीलपैकी एखादा प्रश्न निवडा.",
};

const clean = (text) => text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "");
const SEEN_KEY = "bt_noto_seen";
const readSeen = () => {
  try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; }
};
const markSeen = () => {
  try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* storage can be blocked */ }
};
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Shows a reply a few letters at a time so Noto seems to talk. Reports when it has finished. */
function Typed({ text, animate, onTalking }) {
  const [shown, setShown] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (!animate || reducedMotion()) { setShown(text.length); onTalking(false); return undefined; }
    onTalking(true);
    const step = Math.max(1, Math.ceil(text.length / 90));
    const id = setInterval(() => {
      setShown((n) => {
        if (n + step >= text.length) { clearInterval(id); onTalking(false); return text.length; }
        return n + step;
      });
    }, 28);
    return () => { clearInterval(id); onTalking(false); };
  }, [text, animate, onTalking]);
  return <>{text.slice(0, shown)}</>;
}

export default function ChatWidget({ guest = false, pathname = "/" }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  const [messages, setMessages] = useState([]); // { role: "user" | "assistant" | "error", text, fresh? }
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [talking, setTalking] = useState(false);
  const [speakOn, setSpeakOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [bubble, setBubble] = useState(() => !readSeen());
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const recognizer = useRef(null);
  const hasMic = typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasVoice = typeof window !== "undefined" && "speechSynthesis" in window;

  const chips = guest ? GUEST_KEYS.map((k) => GUEST[k].q[lang]) : (PAGE_CHIPS[pathname] || PAGE_CHIPS["/"]).map((key) => CHIPS[key][lang]);
  const mood = busy ? "thinking" : talking ? "speaking" : "idle";

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, busy, open]);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); recognizer.current?.abort?.(); }, []);

  const toggle = () => {
    setOpen((v) => !v);
    setBubble(false);
    markSeen();
  };

  const speak = useCallback((text) => {
    if (!hasVoice) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    u.lang = hasDevanagari ? (lang === "hi" ? "hi-IN" : "mr-IN") : "en-IN";
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang === u.lang) || window.speechSynthesis.getVoices().find((v) => v.lang.startsWith(u.lang.slice(0, 2)));
    if (voice) u.voice = voice;
    u.onstart = () => setTalking(true);
    u.onend = () => setTalking(false);
    u.onerror = () => setTalking(false);
    window.speechSynthesis.speak(u);
  }, [hasVoice, lang]);

  const send = async (raw) => {
    const text = (raw ?? input).trim();
    if (!text || busy) return;
    const history = messages.filter((m) => m.role !== "error").slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m.map((x) => ({ ...x, fresh: false })), { role: "user", text }]);
    setInput("");
    if (guest) {
      const hit = GUEST_KEYS.find((k) => Object.values(GUEST[k].q).includes(text));
      const reply = hit ? GUEST[hit].a[lang] : GUEST_FALLBACK[lang];
      setMessages((m) => [...m, { role: "assistant", text: reply, fresh: true }]);
      if (speakOn) speak(reply);
      return;
    }
    setBusy(true);
    try {
      const data = await api("/assistant/chat/", { method: "POST", json: { message: text, history } });
      const reply = clean(data.reply);
      setMessages((m) => [...m, { role: "assistant", text: reply, fresh: true }]);
      if (speakOn) speak(reply);
    } catch (err) {
      setMessages((m) => [...m, { role: "error", text: err.message || "Something went wrong. Please try again." }]);
    } finally {
      setBusy(false);
    }
  };

  const listen = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    if (listening) { recognizer.current?.stop(); return; }
    const r = new Recognition();
    recognizer.current = r;
    r.lang = LANGS[lang].speech;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onstart = () => setListening(true);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    r.onresult = (e) => {
      const said = e.results?.[0]?.[0]?.transcript;
      if (said) send(said);
    };
    r.start();
  };

  const toggleSpeak = () => {
    if (speakOn) window.speechSynthesis?.cancel();
    setSpeakOn((v) => !v);
  };

  return (
    <div className="no-print">
      {open ? (
        <section
          role="dialog"
          aria-label="Chat with Noto"
          className="fixed inset-x-2 bottom-2 top-16 z-50 flex flex-col overflow-hidden rounded-2xl border border-hairline bg-background shadow-2xl sm:inset-x-auto sm:bottom-24 sm:right-4 sm:top-auto sm:h-[34rem] sm:w-[24rem]"
        >
          <header className="flex items-center gap-3 border-b border-hairline px-4 py-3">
            <Mascot size={52} mood={mood} />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold leading-tight">Noto</h2>
              <p className="truncate text-xs text-muted-foreground">{mood === "thinking" ? "Thinking…" : guest ? "Ask me about the app" : "Ask me about your money"}</p>
            </div>
            <div role="group" aria-label="Language" className="flex overflow-hidden rounded-lg border border-hairline text-xs font-semibold">
              {Object.entries(LANGS).map(([key, l]) => (
                <button key={key} type="button" aria-pressed={lang === key} onClick={() => setLang(key)}
                  className={cn("px-2 py-1.5", lang === key ? "bg-brand/20 text-brand-ink" : "text-muted-foreground hover:text-foreground")}>
                  {l.label}
                </button>
              ))}
            </div>
            {hasVoice ? (
              <button type="button" onClick={toggleSpeak} aria-pressed={speakOn} aria-label={speakOn ? "Turn off spoken answers" : "Turn on spoken answers"}
                className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70">
                {speakOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
              </button>
            ) : null}
            <button type="button" onClick={toggle} aria-label="Close chat"
              className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70">
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-hairline bg-surface px-3.5 py-2.5 text-sm leading-relaxed">{guest ? GUEST_FALLBACK[lang] : LANGS[lang].greeting}</div>
            {messages.map((m, i) => (
              <div key={i} className={cn("flex", m.role === "user" && "justify-end")}>
                <div
                  className={cn(
                    "max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                    m.role === "user" && "rounded-tr-sm bg-brand text-on-brand",
                    m.role === "assistant" && "rounded-tl-sm border border-hairline bg-surface",
                    m.role === "error" && "rounded-tl-sm border border-danger/40 bg-danger/10 text-danger",
                  )}
                >
                  {m.role === "assistant" ? <Typed text={m.text} animate={Boolean(m.fresh) && i === messages.length - 1} onTalking={setTalking} /> : m.text}
                </div>
              </div>
            ))}
            {busy ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Noto is thinking…
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-hairline px-4 py-2.5">
            {chips.map((c) => (
              <button key={c} type="button" disabled={busy} onClick={() => send(c)}
                className="shrink-0 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs font-medium hover:border-brand/50 hover:bg-brand/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70">
                {c}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-center gap-2 border-t border-hairline p-3">
            <label htmlFor="noto-input" className="sr-only">Ask Noto a question</label>
            <input id="noto-input" ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} autoComplete="off"
              placeholder={lang === "en" ? "Try: Can I spend ₹2,000 on shopping?" : lang === "hi" ? "पूछिए: क्या मैं ₹2,000 की शॉपिंग कर सकता हूँ?" : "विचारा: मी ₹2,000 ची खरेदी करू शकतो का?"}
              className="h-10 min-w-0 flex-1 rounded-xl border border-hairline bg-surface px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-brand/60 focus:ring-2 focus:ring-brand/40" />
            {hasMic ? (
              <button type="button" onClick={listen} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak your question"}
                className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border border-hairline hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70", listening && "border-danger/60 text-danger")}>
                <Mic className="size-4" aria-hidden="true" />
              </button>
            ) : null}
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground">
              <SendHorizontal className="size-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : null}

      <div className="fixed bottom-4 right-4 z-50 flex items-end gap-2">
        {bubble && !open ? (
          <div role="status" className="noto-bubble mb-2 max-w-[11rem] rounded-2xl rounded-br-sm border border-hairline bg-background px-3 py-2 text-xs font-medium shadow-lg">
            {guest ? "Hi! Ask me how this app works" : "New: ask me anything about your money"}
          </div>
        ) : null}
        <button type="button" onClick={toggle} aria-expanded={open} aria-label={open ? "Close chat with Noto" : "Open chat with Noto"}
          className="noto-launcher rounded-2xl border border-hairline bg-background p-2 shadow-xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70">
          <Mascot size={60} mood={mood} />
        </button>
      </div>
    </div>
  );
}

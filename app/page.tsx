"use client";

import { useEffect, useRef, useState } from "react";
import AvatarScene from "@/components/AvatarScene";

type Message = { role: "user" | "assistant"; content: string };

// Minimal typed shapes for the Web Speech API (no `any` needed).
type SpeechRecognitionResultLike = { transcript: string };
type SpeechRecognitionEventLike = {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
};
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hello. I'm Nyra. What would you like to explore today?" }
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  // Fix: voices load asynchronously in Chrome — getVoices() is often empty
  // on first call. Listen for voiceschanged so speak() can pick a voice.
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  function speak(text: string) {
    if (!voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const preferred = voices.find(v => /female|samantha|aria|jenny|zira|google.*english/i.test(v.name));
    if (preferred) utterance.voice = preferred;
    utterance.rate = 0.94;
    utterance.pitch = 1.08;
    utterance.volume = 1;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  async function sendMessage(value = input) {
    const text = value.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-12) })
      });
      // Fix: a non-JSON error body used to crash response.json() with an
      // unhandled rejection. Parse defensively instead.
      const data = (await response.json().catch(() => null)) as { reply?: unknown; error?: unknown } | null;
      if (!response.ok) throw new Error(typeof data?.error === "string" ? data.error : "The assistant couldn't respond.");
      const answer = typeof data?.reply === "string" && data.reply
        ? data.reply
        : "I couldn't create a response. Please try again.";
      setMessages(prev => [...prev, { role: "assistant", content: answer }]);
      speak(answer);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setMessages(prev => [...prev, { role: "assistant", content: message }]);
    } finally { setBusy(false); }
  }

  function startListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages(prev => [...prev, { role: "assistant", content: "Voice input isn't supported in this browser. Try Chrome, or type your message." }]);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) sendMessage(transcript);
    };
    recognition.start();
  }

  return (
    <main className="site-shell">
      <div className="grain" />
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">N</span><span>NYRA<span className="brand-dot">.</span></span></a>
        <div className="top-status"><span className="status-light" /> SYSTEM ONLINE</div>
        <button className={`sound-toggle ${voiceOn ? "active" : ""}`} onClick={() => { setVoiceOn(!voiceOn); window.speechSynthesis?.cancel(); }}>
          <span className="sound-icon">♫</span> VOICE {voiceOn ? "ON" : "OFF"}
        </button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> YOUR PERSONAL AI INTERFACE</p>
          <h1>A new kind<br/>of <em>connection.</em></h1>
          <p className="intro">Intelligence with a human touch. Meet Nyra — an AI assistant designed to listen, think and create alongside you.</p>
          <div className="hero-meta"><span>01 / CONVERSATION</span><span className="meta-line" /><span>ALWAYS CURIOUS</span></div>
        </div>

        <div className="visual-stage">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="stage-glow" />
          <div className="stage-label stage-label-top">NYRA / AVATAR SYSTEM</div>
          <AvatarScene speaking={speaking} listening={listening} thinking={busy} />
          <div className="stage-label stage-label-bottom"><span>●</span> {speaking ? "SPEAKING" : listening ? "LISTENING" : busy ? "THINKING" : "READY"} <span className="label-divider">/</span> 3D PRESENCE</div>
          <div className="side-coordinate">35° 41' 22.2" N<br/>139° 41' 30.1" E</div>
        </div>

        <div className="chat-panel">
          <div className="chat-heading"><div><span className="chat-kicker">LIVE SESSION</span><h2>Talk to Nyra</h2></div><span className="secure-tag">ENCRYPTED UI</span></div>
          <div className="messages">
            {messages.map((message, index) => (
              <div className={`message ${message.role}`} key={index}>
                <span className="message-author">{message.role === "assistant" ? "NYRA" : "YOU"}</span>
                <p>{message.content}</p>
              </div>
            ))}
            {busy && <div className="typing"><i/><i/><i/> <span>NYRA IS THINKING</span></div>}
            <div ref={bottomRef}/>
          </div>
          <form className="composer" onSubmit={e => { e.preventDefault(); sendMessage(); }}>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Write a message..." aria-label="Message Nyra" />
            <button type="button" className={`mic-button ${listening ? "recording" : ""}`} onClick={startListening} aria-label="Speak to Nyra">⌁</button>
            <button className="send-button" disabled={busy || !input.trim()} aria-label="Send message">↗</button>
          </form>
          <div className="chat-foot"><span>POWERED BY AI</span><span>YOUR CONVERSATION STARTS HERE</span></div>
        </div>
      </section>

      <footer className="footer"><span>NYRA INTELLIGENCE © 2026</span><span>MADE BY RISHIKESH SINGH</span><span>BLACK / SILVER EDITION</span></footer>
    </main>
  );
}

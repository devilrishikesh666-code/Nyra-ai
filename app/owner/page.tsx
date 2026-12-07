"use client";

import { useEffect, useState } from "react";

type Status = {
  provider: string;
  model: string;
  apiKeyConfigured: boolean;
  facts: Record<string, string>;
  factCount: number;
  turns: { role: "user" | "assistant"; content: string; at: string }[];
  turnCount: number;
  uptimeSeconds: number;
};

export default function OwnerPage() {
  const [token, setToken] = useState("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadStatus(): Promise<boolean> {
    try {
      const response = await fetch("/api/owner/status");
      if (!response.ok) return false;
      const data = (await response.json()) as Status;
      setStatus(data);
      return true;
    } catch {
      return false;
    }
  }

  useEffect(() => {
    void loadStatus();
  }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/owner/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, totp: code })
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(data?.error || "Login failed.");
      setToken("");
      setCode("");
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  }

  async function clearMemory() {
    if (!window.confirm("Clear all of Nyra's memory (facts and recent turns)?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/owner/memory", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not clear memory.");
      setNotice("Memory cleared.");
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear memory.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/owner/logout");
    setStatus(null);
    setNotice("Signed out.");
  }

  return (
    <main className="site-shell owner-shell">
      <header className="topbar">
        <a className="brand" href="/"><span className="brand-mark">N</span><span>NYRA<span className="brand-dot">.</span></span></a>
        <div className="top-status"><span className="status-light" /> OWNER DASHBOARD</div>
        <a className="sound-toggle" href="/">BACK TO NYRA</a>
      </header>

      <section className="owner-wrap">
        {!status && (
          <div className="chat-panel owner-panel">
            <div className="chat-heading"><div><span className="chat-kicker">TWO-STEP SIGN IN</span><h2>Owner login</h2></div><span className="secure-tag">PRIVATE</span></div>
            <p className="owner-note">Enter your owner token, then the 6-digit code from your authenticator app.</p>
            <form className="owner-form" onSubmit={login}>
              <label>Owner token
                <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="OWNER_DASHBOARD_TOKEN" autoComplete="current-password" />
              </label>
              <label>Authenticator code
                <input type="text" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" inputMode="numeric" autoComplete="one-time-code" />
              </label>
              {error && <p className="owner-error">{error}</p>}
              <button className="send-button owner-submit" type="submit" disabled={busy || !token || code.length !== 6}>SIGN IN</button>
            </form>
          </div>
        )}

        {status && (
          <div className="owner-dash">
            <div className="chat-panel owner-panel">
              <div className="chat-heading"><div><span className="chat-kicker">STATUS</span><h2>Nyra is online</h2></div><span className="secure-tag">SIGNED IN</span></div>
              <dl className="owner-stats">
                <div><dt>Provider</dt><dd>{status.provider}</dd></div>
                <div><dt>Model</dt><dd>{status.model}</dd></div>
                <div><dt>API key set</dt><dd>{status.apiKeyConfigured ? "Yes" : "No"}</dd></div>
                <div><dt>Memory facts</dt><dd>{status.factCount}</dd></div>
                <div><dt>Stored turns</dt><dd>{status.turnCount}</dd></div>
                <div><dt>Uptime</dt><dd>{Math.floor(status.uptimeSeconds / 60)} min</dd></div>
              </dl>
              <div className="owner-actions">
                <button className="sound-toggle" onClick={clearMemory} disabled={busy}>CLEAR MEMORY</button>
                <button className="sound-toggle" onClick={logout} disabled={busy}>LOG OUT</button>
              </div>
              {notice && <p className="owner-note">{notice}</p>}
              {error && <p className="owner-error">{error}</p>}
            </div>

            <div className="chat-panel owner-panel">
              <div className="chat-heading"><div><span className="chat-kicker">MEMORY</span><h2>What Nyra remembers</h2></div></div>
              {status.factCount === 0 ? (
                <p className="owner-note">No facts stored yet. Nyra learns things like your name and likes from chat.</p>
              ) : (
                <ul className="owner-list">
                  {Object.entries(status.facts).map(([key, value]) => (
                    <li key={key}><b>{key}</b><span>{value}</span></li>
                  ))}
                </ul>
              )}
              <div className="chat-heading" style={{ marginTop: 18 }}><div><span className="chat-kicker">RECENT TURNS</span><h2>Latest conversation</h2></div></div>
              {status.turns.length === 0 ? (
                <p className="owner-note">No turns stored yet.</p>
              ) : (
                <ul className="owner-list">
                  {status.turns.slice(-6).map((turn, i) => (
                    <li key={i}><b>{turn.role === "user" ? "YOU" : "NYRA"}</b><span>{turn.content}</span></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      <footer className="footer"><span>NYRA INTELLIGENCE © 2026</span><span>MADE BY RISHIKESH SINGH</span><span>BLACK / SILVER EDITION</span></footer>
    </main>
  );
}

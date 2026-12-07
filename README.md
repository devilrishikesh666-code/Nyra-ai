# NYRA — Cinematic 3D AI Assistant

Made by Rishikesh Singh.

A premium black-and-silver Next.js starter with a Three.js avatar scene, AI chat API, browser speech output, and browser speech recognition input. Nyra remembers facts about you, works with OpenRouter or OpenAI, and has a two-step owner dashboard.

## 1. Requirements
- Node.js 18.17+
- An OpenAI or OpenRouter API key
- A modern browser (Chrome is recommended for speech recognition)

## 2. Install and run
```bash
npm install
cp .env.example .env.local
```
Add your key to `.env.local`:
```env
# OpenRouter is tried first; OpenAI is the fallback.
OPENROUTER_API_KEY=your_openrouter_key_here
OPENROUTER_MODEL=openrouter/auto
OPENAI_API_KEY=your_openai_key_here
OPENAI_MODEL=gpt-4.1-mini
```
Then run:
```bash
npm run dev
```
Open http://localhost:3000.

**Never put your API key in a client-side file or commit `.env.local` to GitHub.** Keys are used only by server routes. Never share `OWNER_DASHBOARD_TOKEN` or `OWNER_TOTP_SECRET` — they are the keys to the owner dashboard.

## 3. Add the anime 3D character
The included scene displays a stylized fallback avatar — a slim woman with long hair in a form-fitting black dress with silver trim. To use a full anime-style 3D character:
1. Obtain or create a VRM 0.x/1.0 character model that you have permission to use.
2. Put it at `public/models/nyra.vrm`.
3. Restart the dev server. The scene will load the VRM model automatically.

Choose a character with a tasteful futuristic outfit, such as a silver-trimmed black jacket or a sleek high-neck outfit. The 3D model needs a VRM-compatible humanoid rig for best results.

### Lip-sync and expressions
The avatar moves its mouth while Nyra speaks, blinks every few seconds, and changes expression: happy while speaking, surprised while listening, and a thoughtful head tilt plus lowered brows while thinking. With a VRM model these use the model's real `aa` / `ih` / `ou`, `blink`, `happy` and `surprised` blendshapes; the built-in fallback avatar uses a moving jaw, blinking eyes and eyebrows instead. Browser speech synthesis does not expose an audio stream, so the mouth follows a syllable-rate rhythm while speaking rather than the exact voice waveform.

## 4. Memory
Nyra remembers simple facts you tell her — for example "my name is Rishikesh" or "I like cricket" — and the last 20 conversation turns. They are stored on the server in `data/memory.json` (gitignored, never committed) and included in the chat prompt so she can refer back to them. The owner can view and clear memory from the dashboard.

## 5. Security
- Security headers (including a Content Security Policy) are set in `middleware.ts`.
- `/api/chat` is rate-limited to 20 requests per minute per IP; owner login is limited to 5 attempts per 15 minutes.
- User messages are capped at 2000 characters; API keys are never logged or returned.
- `GET /api/health` reports provider, model and whether a key is configured — no secret values.

## 6. Owner dashboard (two-step sign in)
Open `/owner`. Sign in needs two steps:
1. Your owner token (`OWNER_DASHBOARD_TOKEN`).
2. A 6-digit code from your authenticator app (`OWNER_TOTP_SECRET`).

Set them up once:
```bash
npm run owner:setup
```
This prints a fresh base32 TOTP secret and an `otpauth://` URL — add it to your authenticator app, then set `OWNER_TOTP_SECRET` (and a strong `OWNER_DASHBOARD_TOKEN`) as server environment variables. The server never auto-creates or stores a secret for you; if you lose it, run the command again and update the server value. A successful login sets an HMAC-signed, httpOnly session cookie valid for 12 hours. The dashboard shows provider/model status, memory facts, recent turns, and lets you clear memory or log out.

## 7. Voice notes
Speech output uses the voices installed in the visitor's browser/device. The selected voice and quality vary by operating system and browser. Browser speech recognition is not supported everywhere and generally requires HTTPS in production. For a consistent custom voice, connect a licensed text-to-speech provider through a server-side API route.

## 8. Production checklist
- Deploy to Vercel or another Node.js host.
- Add `OPENROUTER_API_KEY` (or `OPENAI_API_KEY`), `OWNER_DASHBOARD_TOKEN` and `OWNER_TOTP_SECRET` as server environment variables.
- Use HTTPS for microphone access.
- Add a privacy notice explaining voice input and AI processing.
- Use a properly licensed VRM model and any required attribution.

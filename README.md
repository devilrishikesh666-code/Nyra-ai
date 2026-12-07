# NYRA — Cinematic 3D AI Assistant

A premium black-and-silver Next.js starter with a Three.js avatar scene, AI chat API, browser speech output, and browser speech recognition input.

## 1. Requirements
- Node.js 18.17+
- An OpenAI API key
- A modern browser (Chrome is recommended for speech recognition)

## 2. Install and run
```bash
npm install
cp .env.example .env.local
```
Add your key to `.env.local`:
```env
OPENAI_API_KEY=your_api_key_here
OPENAI_MODEL=gpt-4.1-mini
```
Then run:
```bash
npm run dev
```
Open http://localhost:3000.

**Never put your API key in a client-side file or commit `.env.local` to GitHub.** The key is used only by the server route at `app/api/chat/route.ts`.

## 3. Add the anime 3D character
The included scene displays a stylized fallback avatar. To use a full anime-style 3D character:
1. Obtain or create a VRM 0.x/1.0 character model that you have permission to use.
2. Put it at `public/models/nyra.vrm`.
3. Restart the dev server. The scene will load the VRM model automatically.

Choose a character with a tasteful futuristic outfit, such as a silver-trimmed black jacket or a sleek high-neck outfit. The 3D model needs a VRM-compatible humanoid rig for best results.

### Lip-sync and expressions
The avatar moves its mouth while Nyra speaks, blinks every few seconds, and changes expression: happy while speaking, surprised while listening, and a thoughtful head tilt plus lowered brows while thinking. With a VRM model these use the model's real `aa` / `ih` / `ou`, `blink`, `happy` and `surprised` blendshapes; the built-in fallback avatar uses a moving jaw, blinking eyes and eyebrows instead. Browser speech synthesis does not expose an audio stream, so the mouth follows a syllable-rate rhythm while speaking rather than the exact voice waveform.

## 4. Voice notes
Speech output uses the voices installed in the visitor's browser/device. The selected voice and quality vary by operating system and browser. Browser speech recognition is not supported everywhere and generally requires HTTPS in production. For a consistent custom voice, connect a licensed text-to-speech provider through a server-side API route.

## 5. Production checklist
- Deploy to Vercel or another Node.js host.
- Add `OPENAI_API_KEY` as a server environment variable.
- Use HTTPS for microphone access.
- Add rate limiting, abuse prevention, and usage limits before public launch.
- Add a privacy notice explaining voice input and AI processing.
- Use a properly licensed VRM model and any required attribution.

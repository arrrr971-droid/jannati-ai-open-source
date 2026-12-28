# জান্নাতি — Jannati AI

A small, standalone Bangla AI assistant you can run yourself.
Gemini-style chat UI, Bangla hands-free voice (speech-to-text + text-to-speech
in the browser), conversation memory, and web research with sources.
Zero npm dependencies — just Node.js 18+.

> Honest note: Jannati is your own assistant (name, identity, memory and rules
> are yours to configure), and it talks through Google's Gemini API.
> A tiny own model (Naive Bayes, 520 curated Bengali examples, 17 intents)
> now runs beside Gemini in **shadow mode only** (`own-model.js` +
> `model/model.json`): it predicts and counts agreement in `/api/health`,
> but its answer is never sent to the user, so live quality is unchanged.
> Set `JANNATI_OWN_MODEL_SHADOW=0` to disable it.

## Run locally

```bash
GEMINI_API_KEY=your-key node server.js
```

Then open http://localhost:3000

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | yes | Google Gemini API key (get one free from Google AI Studio) |
| `GEMINI_MODEL` | optional | Primary model (default `gemini-3.8-flash`, with automatic fallback models) |
| `JANNATI_OWNER` | optional | Owner/creator name Jannati states when asked (default `Mohammed Arafat`) |
| `JANNATI_VERSION` | optional | Version Jannati states when asked (default `2`) |
| `PORT` | optional | Port (default 3000) |

**Never commit your API key.** They belong only
in environment variables. `.env` files are git-ignored.

## Deploy free (Render)

1. Fork/clone this repo to your GitHub.
2. On [Render](https://render.com): New → Web Service → pick the repo.
3. Build command `npm install`, start command `node server.js`, Free plan.
4. Set the environment variables above in the Render dashboard.
5. Deploy — you get your own `*.onrender.com` address.
   (Free instances sleep when idle; first open may take ~1 minute.)

A `render.yaml` blueprint is included.

## Features

- Bangla-first chat with markdown rendering, dark/light theme, sidebar history
- Knows her owner/creator (Mohammed Arafat) and version (Version 2) and states them when asked
- Trained knowledge (2026-12-27): curated Tradevian/ZEVRAN TECH/Bangladesh facts in the prompt — knowledge added, not model training
- Conversation memory: real multi-turn context plus remembered user-stated facts (name, where they live, likes, work, "remember…" notes) recalled on ask; facts live in the browser's chat history (last 60 messages, same device), the server keeps no user database; "new chat" clears memory
- Opens and reads links/websites you share (or a bare domain name) and answers from the page, with SSRF protection against private/local addresses
- Hands-free voice mode: speak Bangla → Jannati replies aloud → listens again; prefers natural Google/neural Bengali voices and lets you pick a voice in the sidebar
- Web research with source links when a question needs current information
- Automatic fallback across Gemini Flash models if one is busy/out of quota
- Public chat for everyone (no password), protected by per-IP rate limits (20 messages / 10 min) and a global daily cap so one visitor cannot burn the API quota; installable as a PWA
- `/api/health` endpoint for diagnostics (never exposes the key value)

## License

[MIT](LICENSE) — free to use, copy, modify and share.

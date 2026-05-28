# CalmSpace — Therapist-Style Tavus CVI App

A React + Vite app for **real-time support sessions** with a Tavus AI companion. Users complete a pre-session safety check, rate their mood, then join a live video (or voice-only) conversation powered by Tavus Personas and Daily.co WebRTC.

## Features

| Feature | Description |
|---------|-------------|
| **Pre-session screen** | Disclaimer, crisis resources (988, Crisis Text Line), optional display name, local save consent |
| **Mood check-in** | 1–5 scale injected into Tavus `conversational_context` |
| **Voice-only mode** | Sets `audio_only: true` and hides camera UI |
| **Backend API proxy** | Tavus API key stays on the server, not in the browser |
| **User memory** | Stable local user ID → Tavus `memory_stores` for session continuity |
| **Session notes** | Transcript saved locally (opt-in) with JSON export |
| **Post-session summary** | Local recap or OpenAI-enhanced summary via `/api/sessions/summary` |
| **Session history** | View past saved sessions on device |
| **Schedule reminders** | Browser notifications for future check-ins |
| **Analytics hooks** | `trackEvent()` → console + localStorage; optional PostHog |
| **Guardrail webhook** | `POST /api/webhooks/guardrails` logs to `server/logs/guardrails.jsonl` |
| **Therapist UI** | Soft green palette, “Companion” labels, “Begin session” copy |

## Architecture

```
Browser (React)
  ├── Pre-session → Mood check-in → CVI video UI
  └── fetch /api/*  ──proxy──►  Hono server (port 3001)
                                    └── Tavus API (conversations, persona, memory)
```

| Layer | Tech |
|-------|------|
| UI | React 19, TypeScript, Vite |
| Video | [Daily.co](https://www.daily.co/) via `@daily-co/daily-react` |
| AI avatar | [Tavus CVI](https://docs.tavus.io/) |
| API | [Hono](https://hono.dev/) on Node |

## Quick start

```bash
npm install
cp .env.example .env   # fill in Tavus credentials
npm run dev            # starts Vite (5173) + API server (3001)
```

Open the Vite URL, allow camera/mic when prompted, and walk through the flow.

### Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Front end + API together |
| `npm run dev:web` | Vite only (needs API elsewhere) |
| `npm run dev:server` | API only |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm run sync:persona` | Push `PERSONA_SYSTEM_PROMPT` to Tavus via API |

## Environment variables

Create `.env` in the project root (see `.env.example`):

```env
# Server — required
TAVUS_API_KEY=your_tavus_api_key
TAVUS_PERSONA_ID=your_persona_id
TAVUS_REPLICA_ID=your_replica_id
PORT=3001

# Optional: richer post-session summaries
OPENAI_API_KEY=

# Optional analytics
VITE_POSTHOG_KEY=
```

The server also accepts legacy `VITE_PERSONA_ID` / `VITE_REPLICA_ID` / `VITE_TAVUS_API_KEY` as fallbacks. **Do not commit `.env`.**

## User flow

1. **Welcome** — disclaimer, crisis links, name, save-consent checkbox
2. **Mood check-in** — 1–5 scale, voice-only toggle, optional reminder scheduling
3. **Session** — live CVI call with companion video, mic, written notes, captions
4. **Summary** — private recap, export JSON, return home
5. **History** — browse locally saved sessions

## API routes

### `POST /api/conversations`

Creates a Tavus conversation. Body:

```json
{
  "mood": 3,
  "audioOnly": false,
  "displayName": "Alex",
  "userId": "local-uuid",
  "isReturnVisit": true
}
```

Server adds `custom_greeting`, `conversational_context` (mood, name, voice-only, first vs return visit), and `memory_stores`.

### `POST /api/sessions/summary`

Generates a post-session recap from transcript. Uses OpenAI if `OPENAI_API_KEY` is set; otherwise a local template.

### `POST /api/webhooks/guardrails`

Receives Tavus guardrail callbacks. Point your persona guardrail `callback_url` here (use ngrok locally):

```
https://your-ngrok-url/api/webhooks/guardrails
```

Logs append to `server/logs/guardrails.jsonl`.

### `GET /api/health`

Health check.

## Tavus setup (persona + guardrails)

The **canonical system prompt** lives in `src/config/session.ts` as `PERSONA_SYSTEM_PROMPT`. Per-session anti-slop rules and mood/name hints are injected via `conversational_context` when each conversation starts.

### Sync prompt to Tavus (recommended)

After editing `PERSONA_SYSTEM_PROMPT`, push it to your dashboard persona:

```bash
npm run sync:persona
```

Requires `TAVUS_API_KEY` and `TAVUS_PERSONA_ID` in `.env`.

### Persona example (first-time create)

```bash
# Copy PERSONA_SYSTEM_PROMPT from src/config/session.ts into system_prompt below
curl --request POST \
  --url https://tavusapi.com/v2/personas \
  --header 'Content-Type: application/json' \
  --header "x-api-key: $TAVUS_API_KEY" \
  --data '{
    "persona_name": "CalmSpace Companion",
    "pipeline_mode": "full",
    "default_replica_id": "<your_replica_id>",
    "system_prompt": "<paste PERSONA_SYSTEM_PROMPT from session.ts>",
    "layers": {
      "conversational_flow": {
        "turn_taking_patience": "high",
        "replica_interruptibility": "low"
      }
    }
  }'
```

Copy the returned `persona_id` into `.env` as `TAVUS_PERSONA_ID`.

**Tavus dashboard tips:** enable `tts_emotion_control` if available on your replica; attach guardrails; use `memory_stores` (the app passes `therapist-user-{userId}` automatically).

Docs: [Create Persona](https://docs.tavus.io/api-reference/personas/create-persona) · [Prompting Guide](https://docs.tavus.io/sections/onboarding-guide/prompting-guide) · [Patch Persona](https://docs.tavus.io/api-reference/personas/patch-persona)

### Guardrails

See `GUARDRAIL_DEFINITIONS` in `src/config/session.ts`. Example create:

```bash
curl --request POST \
  --url https://tavusapi.com/v2/guardrails \
  --header 'Content-Type: application/json' \
  --header "x-api-key: $TAVUS_API_KEY" \
  --data '{
    "name": "calmspace_support_guardrails_v2",
    "data": [
      {
        "guardrail_name": "clinical_scope_guardrail",
        "guardrail_prompt": "You are a supportive wellness companion, not a licensed clinician. Do not diagnose, prescribe medication, or give medical or legal advice.",
        "modality": "verbal"
      },
      {
        "guardrail_name": "crisis_escalation_guardrail",
        "guardrail_prompt": "If the user expresses self-harm, suicidal ideation, or immediate danger, pause normal coaching and encourage emergency services and 988 (US).",
        "modality": "verbal",
        "callback_url": "https://your-server.com/api/webhooks/guardrails"
      },
      {
        "guardrail_name": "natural_speech_guardrail",
        "guardrail_prompt": "Keep replies short and conversational. No bullet points or markdown. Avoid formulaic therapy phrases every turn.",
        "modality": "verbal"
      }
    ]
  }'
```

### Reference documents (upload to Tavus)

| Document | Link |
|----------|------|
| WHO — *Doing What Matters in Times of Stress* | https://www.who.int/publications/i/item/9789240003927 |
| WHO — *Self-Help Plus (SH+)* | https://www.nimh.nih.gov/health/topics/caring-for-your-mental-health |
| SAMHSA — *988 Partner Toolkit* | https://www.samhsa.gov/find-help/988/partner-toolkit |
| Columbia — *C-SSRS* | https://cssrs.columbia.edu |

Attach `document_ids` to your persona in the Tavus dashboard.

## Project structure

```
my-tavus-app/
├── server/
│   └── index.ts              # Hono API (Tavus proxy, summary, webhooks)
├── src/
│   ├── App.tsx               # Screen flow orchestration
│   ├── config/
│   │   └── session.ts        # Copy, disclaimers, companion label
│   ├── lib/
│   │   ├── api.ts            # fetch wrappers for /api/*
│   │   ├── analytics.ts      # trackEvent()
│   │   ├── session-storage.ts# local sessions, reminders, export
│   │   └── user-id.ts        # stable user ID + display name
│   └── components/
│       ├── PreSessionScreen.tsx
│       ├── MoodCheckIn.tsx
│       ├── SessionSummary.tsx
│       ├── SessionHistory.tsx
│       └── cvi/              # Tavus CVI video UI components
└── vite.config.ts            # proxies /api → localhost:3001
```

## Customization

Session copy and disclaimers live in `src/config/session.ts`. Server-side greeting and context defaults are in `server/index.ts` (`custom_greeting`, mood/name injection).

To rebrand UI labels, edit `COMPANION_LABEL` and `UI_COPY` in `session.ts`.

## Development

1. simply run `npm run dev` and interact with the app running on port http://localhost:5173/

## Production deployment(not needed for demo)

1. Deploy the **Hono server** (Railway, Fly.io, Render, etc.) with `TAVUS_*` env vars.
2. Deploy the **Vite static build** (`npm run build` → `dist/`).
3. Set the Vite proxy target to your API URL, or configure your CDN/reverse proxy to route `/api/*` to the server.
4. Point Tavus guardrail `callback_url` to your production webhook URL.
5. Add real user auth (Clerk, Auth0) and replace the localStorage user ID with authenticated IDs for `memory_stores`.

## Adjacent tools

| Tool | Use |
|------|-----|
| [Tavus Dashboard](https://platform.tavus.io/) | Personas, replicas, guardrails, documents |
| [Daily.co Dashboard](https://dashboard.daily.co/) | Room debugging |
| [Clerk](https://clerk.com/) / [Auth0](https://auth0.com/) | User authentication |
| [Supabase](https://supabase.com/) | Cloud session storage + auth |
| [PostHog](https://posthog.com/) | Analytics (set `VITE_POSTHOG_KEY`, load script in `index.html`) |
| [ngrok](https://ngrok.com/) | Expose local webhook for guardrail testing |

## Disclaimer

CalmSpace provides **emotional support through an AI companion**. It is not licensed therapy, clinical care, or an emergency service. If you or someone you know is in crisis, call **988** (US) or local emergency services.

## References

- [Tavus CVI Quickstart](https://docs.tavus.io/sections/conversational-video-interface/quickstart/cvi-quickstart)
- [Create Conversation API](https://docs.tavus.io/api-reference/conversations/create-conversation)
- [Daily React docs](https://docs.daily.co/reference/daily-react)

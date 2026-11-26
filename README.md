# AI Customer Support Agent

A small full-stack chat app. Users sign up, log in and chat with an AI support assistant. Each user's conversations are stored in MongoDB and can be reopened later.

**Live demo:** _<add Vercel URL>_ · **API:** _<add Render URL>_

> The API runs on Render's free tier and sleeps when idle, so the first request after a pause can take 30–60 seconds.

## Features

- **Auth:** signup, login and logout with JWT. Passwords are hashed with bcrypt (cost 12). Routes are protected on both the client and the server.
- **Chat:** messages go to an LLM through OpenRouter and the reply is shown in the chat window.
- **History:** every conversation is saved per user in MongoDB. The sidebar lists past chats, and you can open or delete them.
- **Isolation:** every query is filtered by `userId`, so one user cannot read, write to or delete another user's conversation (the API returns 404).
- **Resilient AI calls:**
  - The model name comes from an env var, with an ordered list of fallback models.
  - If a model rejects the `system` role, the call is retried once with the instructions folded into the first user message.
  - If every model fails, the user gets a friendly reply. That failed reply is flagged and is not sent back to the model as context.
- **Bonus features:**
  - Typing indicator.
  - Rate limiting: 20 messages a minute, 120 chat API calls a minute, 50 auth attempts per 15 minutes.
  - Dev/prod config: `NODE_ENV` on the server, Vite `.env.*` files on the client.
- **UX:**
  - Enter sends, Shift+Enter adds a new line.
  - The message box grows as you type.
  - Starter prompts on an empty chat.
  - Each conversation has its own URL (`/c/:id`).
  - Mobile layout with a slide-out sidebar.
  - Dark mode.

## Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | React 18, Vite, React Router, Axios, plain CSS |
| Backend  | Node 20, Express 5, Mongoose, jsonwebtoken, bcryptjs, zod, helmet, cors, express-rate-limit |
| Database | MongoDB Atlas (optional local MongoDB 7 container via a Compose profile) |
| AI       | OpenRouter chat completions API (free models) |
| DevOps   | Docker, Docker Compose, nginx (serves the client), Render + Vercel |

## Architecture

```
Browser (React + Vite)
   │  Axios, Authorization: Bearer <JWT>
   ▼
Express API ── /auth/signup, /auth/login, /auth/me
   │        ── /chat/send, /chat/history, /chat/history/:id
   ├──► MongoDB   (users, conversations with embedded messages)
   └──► OpenRouter (LLM reply; last 20 messages sent as context)
```

```
.
├── client/                 React app (Vite)
│   ├── src/api.js          Axios instance: adds the token, logs out on 401
│   ├── src/context/        AuthContext (session state, checks token via /auth/me)
│   ├── src/components/     ProtectedRoute, Sidebar, MessageList, Composer
│   ├── src/pages/          AuthPage (login/signup), ChatPage
│   ├── Dockerfile, nginx.conf, vercel.json
├── server/
│   ├── src/config/env.js   Env loading and checks
│   ├── src/models/         User, Conversation (messages embedded)
│   ├── src/middleware/     JWT auth, central error handler
│   ├── src/routes/         auth.js, chat.js
│   ├── src/services/llm.js OpenRouter client with model fallback
│   ├── src/app.js          Express app (security, CORS, rate limits)
│   └── src/index.js        DB connect and listen
└── docker-compose.yml      server + client (+ optional local mongo profile)
```

### Data model

```
User:         { _id, email (unique, lowercase), passwordHash, createdAt, updatedAt }
Conversation: { _id, userId (indexed), title, createdAt, updatedAt,
                messages: [ { role: 'user' | 'assistant', content, error?, createdAt } ] }
```

## Getting started

You need an OpenRouter API key, which is free: create one at https://openrouter.ai/keys.

### Option A: Docker (recommended)

```bash
git clone <repo-url> && cd <repo>
cp server/.env.example server/.env
# edit server/.env: set MONGO_URI (your MongoDB Atlas connection string),
# JWT_SECRET (e.g. `openssl rand -hex 32`) and OPENROUTER_API_KEY
docker compose up --build
```

Open http://localhost:3000. The API runs on http://localhost:5000 and connects to the MongoDB Atlas cluster set in `MONGO_URI`.

**No Atlas cluster?** Run MongoDB inside Compose instead. Set `MONGO_URI=mongodb://mongo:27017/support_agent` in `server/.env`, then run:

```bash
docker compose --profile local-db up --build
```

> **macOS:** AirPlay Receiver often uses port 5000. If startup fails with "address already in use", run
> `API_PORT=5001 docker compose up --build` (or copy `.env.example` to `.env` in the repo root and set `API_PORT`).
> The client is built against that port automatically.

### Option B: Run locally without Docker

Requires Node 18+ and a MongoDB instance (local or Atlas).

```bash
# API
cd server
cp .env.example .env        # set MONGO_URI, JWT_SECRET, OPENROUTER_API_KEY
npm install
npm run dev                 # http://localhost:5000

# Client (new terminal)
cd client
cp .env.example .env.local  # VITE_API_URL=http://localhost:5000
npm install
npm run dev                 # http://localhost:5173
```

## Environment variables

### Server (`server/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | no | `5000` | Port the API listens on |
| `NODE_ENV` | no | `development` | `production` hides error details and trusts the proxy for rate-limit IPs |
| `MONGO_URI` | **yes** | – | MongoDB connection string |
| `JWT_SECRET` | **yes** | – | Long random string used to sign tokens |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime |
| `CLIENT_URL` | no | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `OPENROUTER_API_KEY` | **yes** for AI | – | OpenRouter key |
| `OPENROUTER_MODEL` | no | `nvidia/nemotron-3.5-lightning:free` | Primary model |
| `OPENROUTER_FALLBACK_MODELS` | no | – | Comma-separated models tried in order if the primary fails |

Free models on OpenRouter change often. Check https://openrouter.ai/models?q=free and update `OPENROUTER_MODEL` if needed; no code change is required.

### Client (`client/.env.local`, `.env.development`, `.env.production`)

| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Base URL of the API (no trailing slash). Read at build time. |

## API

All `/chat/*` routes need an `Authorization: Bearer <token>` header. Errors are returned as `{ "error": "message" }`.

| Method | Path | Body | Success response |
|--------|------|------|------------------|
| `GET` | `/health` | – | `200 { ok: true }` |
| `POST` | `/auth/signup` | `{ email, password }` (password ≥ 8 chars) | `201 { token, user }` · `409` if the email is taken |
| `POST` | `/auth/login` | `{ email, password }` | `200 { token, user }` · `401` for invalid credentials |
| `GET` | `/auth/me` | – | `200 { user }` |
| `POST` | `/chat/send` | `{ message, conversationId? }` | `200 { conversationId, title, reply, messages }` |
| `GET` | `/chat/history` | – | `200 [ { id, title, updatedAt } ]` (newest first) |
| `GET` | `/chat/history/:id` | – | `200 { id, title, createdAt, updatedAt, messages }` · `404` if missing or not yours |
| `DELETE` | `/chat/history/:id` | – | `204` |

Leave out `conversationId` to start a new conversation; its title is the first 40 characters of the first message.

```bash
TOKEN=$(curl -s -X POST localhost:5000/auth/signup -H 'Content-Type: application/json' \
  -d '{"email":"me@example.com","password":"password123"}' | jq -r .token)
curl -s -X POST localhost:5000/chat/send -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"message":"How do I reset my password?"}'
```

## Deployment

1. **MongoDB Atlas:** create a free M0 cluster and a database user, allow network access (`0.0.0.0/0` for the demo), and copy the connection string. URL-encode any special characters in the password.
2. **API on Render:** create a Web Service with root directory `server`, build command `npm ci`, and start command `node src/index.js`. Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` and `OPENROUTER_FALLBACK_MODELS`.
3. **Client on Vercel:** set the root directory to `client` (Vite framework preset) and `VITE_API_URL=<Render URL>`. `vercel.json` rewrites all routes to `index.html` so React Router deep links work.
4. Set `CLIENT_URL=<Vercel URL>` on Render and redeploy the API.

## Security notes and known limitations

- **Token storage:** the JWT is kept in `localStorage`, which is simple and fine for this scope but readable by any script if the site had an XSS bug. React escapes all rendered content, and messages are shown as plain text (no `dangerouslySetInnerHTML`). For production, an `httpOnly`, `Secure`, `SameSite` cookie with CSRF protection would be safer.
- **Logout is client-side:** the token is deleted on the client but stays valid until it expires. A server-side denylist or short-lived tokens with refresh tokens would fix this.
- **Free models:** OpenRouter free models are rate-limited, can be slow, and are added or removed often. The model list is configurable, and failures return a friendly message.
- **Cold starts:** Render's free tier sleeps after inactivity.
- Replies are not streamed; the typing indicator shows while the full reply is generated.
- Rate limits are stored in memory per instance. A multi-instance deployment would need a shared store such as Redis.

# AI Customer Support Agent

A full-stack AI customer support chat app, built for the Virallens Full Stack Challenge.

## Overview

Users sign up and log in with JWT authentication, then chat with an AI support assistant powered by OpenRouter. Each conversation is stored in MongoDB under the user's account and can be reopened later from the sidebar. The project runs with `docker compose up`, and the live version uses free tiers of Vercel, Render and MongoDB Atlas.

## Live demo

| | URL |
|---|---|
| **App (Vercel)** | https://virallens-full-stack-challenge.vercel.app |
| **API (Render)** | https://ai-support-agent-api-up9i.onrender.com ([health check](https://ai-support-agent-api-up9i.onrender.com/health)) |
| **Repository** | https://github.com/skbhoi2001/Virallens_Full_Stack_Challenge. |

> **Note:** the API runs on Render's free tier, which sleeps after about 15 minutes of inactivity. The first request after that can take 30–60 seconds, and later requests are fast.

## Requirements checklist

| Area | Requirement | Where it is implemented |
|------|-------------|-------------------------|
| Auth | Signup, login, logout with JWT; bcrypt; protected routes | [server/src/routes/auth.js](server/src/routes/auth.js), [server/src/middleware/auth.js](server/src/middleware/auth.js), [client/src/components/ProtectedRoute.jsx](client/src/components/ProtectedRoute.jsx) |
| Chat | Input box, AI replies, history per user in MongoDB, past conversations | [server/src/routes/chat.js](server/src/routes/chat.js), [client/src/pages/ChatPage.jsx](client/src/pages/ChatPage.jsx) |
| AI | OpenRouter (or Hugging Face) | [server/src/services/llm.js](server/src/services/llm.js) |
| Backend | `/auth/signup`, `/auth/login`, `/chat/send`, `/chat/history` | All four, plus `/auth/me`, `/chat/history/:id` and `DELETE /chat/history/:id` |
| Frontend | React, Axios, secure token handling, CSS | React 18 + Vite, an Axios instance with interceptors ([client/src/api.js](client/src/api.js)), plain CSS |
| DevOps | Dockerized, works with `docker compose up` | [docker-compose.yml](docker-compose.yml), [server/Dockerfile](server/Dockerfile), [client/Dockerfile](client/Dockerfile) |
| Bonus | Typing indicator | [client/src/components/MessageList.jsx](client/src/components/MessageList.jsx) |
| Bonus | Rate limiting | [server/src/app.js](server/src/app.js) (express-rate-limit) |
| Bonus | Dev/prod config | `NODE_ENV` on the server; Vite `.env.*` files and a production build that requires `VITE_API_URL` |
| Delivery | `client/`, `server/`, `.env.example`, README, deployed link | This repo and the live links above |

## Features

- **Authentication**
  - Signup, login and logout with JWT (7-day expiry by default).
  - Passwords are hashed with bcrypt (cost 12) and never returned by the API.
  - Emails are stored lowercase and trimmed; inputs are validated with zod (valid email, password of at least 8 characters).
  - Protected routes on both sides: an Express middleware on the server, and `ProtectedRoute` on the client. On page load, a saved token is checked with `/auth/me`.
  - A single Axios interceptor handles any 401: it deletes the token and signs the user out without reloading the page. Network errors and Render cold starts do **not** log the user out, and logging out in one tab signs out the others.
- **Chat**
  - Messages go to an LLM through OpenRouter. The last 20 messages are sent as context, so the assistant remembers what was said earlier in the conversation.
  - Every conversation is saved per user in MongoDB. The sidebar lists past chats, newest first, and each one can be opened or deleted.
  - Each conversation has its own URL (`/c/:id`), so a refresh keeps you in the same chat.
  - Every database query is filtered by `userId`, so a user cannot read, write to or delete another user's conversation. The API returns 404.
- **Resilient AI calls**
  - The model name comes from an env var, with an ordered list of fallback models.
  - If a model rejects the `system` role, the call is retried once with the instructions moved into the first user message.
  - If every model fails, the user gets a friendly reply. That failed reply is flagged and is not sent back to the model as context.
- **Bonus**
  - Animated typing indicator while the assistant is replying.
  - Rate limiting per IP:
    - `/auth/login`: 10 **failed** attempts per 15 minutes for each IP + email pair, as brute-force protection. This locks out guessing on one account without blocking everyone else on a shared office, college or mobile network. A looser cap of 100 failed attempts per IP stops one client from trying many accounts. Successful logins don't count.
    - `/auth/signup`: 10 accounts per hour.
    - `/chat/send`: 20 messages per minute.
    - Other `/auth` and `/chat` routes: 100 per 15 minutes and 120 per minute.
    - Over the limit, the API returns 429 with a JSON error and standard `RateLimit` headers.
  - Dev/prod configuration: `NODE_ENV` on the server, and Vite `.env.development` / `.env.local` files plus Vercel environment variables on the client.
- **Security**
  - `helmet` HTTP headers, with CORS limited to the origins listed in `CLIENT_URL`.
  - A strict Content-Security-Policy on the client (Vercel and nginx): only the app's own scripts and styles can run, there are no inline scripts and no `eval`, and the page can only call its own API.
  - A 10 kb limit on JSON request bodies; error details are hidden in production.
  - Messages are rendered as plain text, never as HTML.
- **UX**
  - Enter sends, Shift+Enter adds a new line, and the message box grows as you type.
  - Starter prompts on an empty chat, and auto-scroll to the newest message.
  - Mobile layout with a slide-out sidebar, and automatic dark mode.

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite 6, React Router 6, Axios, plain CSS |
| Backend | Node 20, Express 5, Mongoose 9, jsonwebtoken, bcryptjs, zod, helmet, cors, express-rate-limit |
| Database | MongoDB Atlas (optional local MongoDB 7 container through a Compose profile) |
| AI | OpenRouter chat completions API, using free models |
| DevOps | Docker, Docker Compose, nginx (serves the built client), Render (API), Vercel (client) |

## Architecture

```
Browser (React + Vite)          ── hosted on Vercel
   │  Axios, Authorization: Bearer <JWT>
   ▼
Express API                     ── hosted on Render
   │  /auth/signup, /auth/login, /auth/me
   │  /chat/send, /chat/history, /chat/history/:id
   ├──► MongoDB Atlas  (users, conversations with embedded messages)
   └──► OpenRouter     (LLM reply; last 20 messages sent as context)
```

### What happens when a user sends a message

1. The client shows the user's message immediately, turns on the typing indicator, and calls `POST /chat/send` with the message and, if there is one, the `conversationId`.
2. The server checks the JWT. It then either loads the conversation (only if it belongs to this user) or creates a new one, titled with the first 40 characters of the message.
3. The server adds the user message, sends the recent history to OpenRouter, adds the reply and saves the conversation.
4. The client replaces its message list with the saved messages, switches the URL to `/c/:id`, and refreshes the sidebar.

### Project structure

```
.
├── client/                        React app (Vite)
│   ├── src/api.js                 Axios instance: adds the token, logs out on 401
│   ├── src/context/AuthContext.jsx Session state; checks a saved token with /auth/me
│   ├── src/components/            ProtectedRoute, Sidebar, MessageList, Composer
│   ├── src/pages/                 AuthPage (login/signup), ChatPage
│   ├── Dockerfile, nginx.conf     Production image (build, then serve with nginx)
│   └── vercel.json                Vercel build, SPA rewrites, cache and security headers
├── server/
│   ├── src/config/env.js          Loads and checks env vars
│   ├── src/models/                User, Conversation (messages embedded)
│   ├── src/middleware/            JWT auth, central error handler
│   ├── src/routes/                auth.js, chat.js
│   ├── src/services/llm.js        OpenRouter client with model fallback
│   ├── src/app.js                 Express app (helmet, CORS, rate limits, routes)
│   ├── src/index.js               Connects to MongoDB and starts the server
│   └── Dockerfile
├── docker-compose.yml             server + client (+ optional local mongo profile)
└── render.yaml                    Render Blueprint for the API
```

### Data model

```
User:         { _id, email (unique, lowercase), passwordHash, createdAt, updatedAt }
Conversation: { _id, userId (indexed), title, createdAt, updatedAt,
                messages: [ { _id, role: 'user' | 'assistant', content, error?, createdAt } ] }
```

Messages are stored inside their conversation, so opening a chat takes a single query. An index on `{ userId, updatedAt }` keeps the sidebar list fast.

## Setup

You need:
- Node 18+ (20 recommended).
- A MongoDB connection string: a free [MongoDB Atlas](https://www.mongodb.com/atlas) M0 cluster, or a local MongoDB.
- An OpenRouter API key. Keys are free: https://openrouter.ai/keys

```bash
git clone https://github.com/skbhoi2001/Virallens_Full_Stack_Challenge..git
cd Virallens_Full_Stack_Challenge.
```

### Setup without Docker

```bash
# 1) API
cd server
cp .env.example .env    # set MONGO_URI, JWT_SECRET (openssl rand -hex 32), OPENROUTER_API_KEY
npm install
npm run dev             # http://localhost:5000  (nodemon, restarts on changes)

# 2) Client (new terminal)
cd client
npm install
npm run dev             # http://localhost:5173
```

The client reads `VITE_API_URL` from `client/.env.development` (`http://localhost:5000`). To use a different API address, create `client/.env.local` with `VITE_API_URL=...`.

> **macOS:** AirPlay Receiver often holds port 5000, and the browser then reports the API calls as CORS errors. Set `PORT=5001` in `server/.env` and `VITE_API_URL=http://localhost:5001` in `client/.env.local`, then restart both.

### Setup with Docker

```bash
cp server/.env.example server/.env
# edit server/.env: MONGO_URI (Atlas connection string), JWT_SECRET, OPENROUTER_API_KEY
docker compose up --build
```

Open http://localhost:3000. The client is served by nginx, and the API runs on http://localhost:5000.

- **No Atlas cluster?** Run MongoDB inside Compose instead. Set `MONGO_URI=mongodb://mongo:27017/support_agent` in `server/.env`, then run `docker compose --profile local-db up --build`.
- **Port 5000 busy (macOS):** run `API_PORT=5001 docker compose up --build`. The client is built against that port automatically. `CLIENT_PORT` changes the client port the same way.
- **Stop:** `docker compose down`. **Logs:** `docker compose logs -f server`.

## Environment variables

### Server (`server/.env`, see [server/.env.example](server/.env.example))

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | no | `5000` | Port the API listens on. Render sets it automatically. |
| `NODE_ENV` | no | `development` | `production` hides error details and trusts the hosting proxy, so rate limits use the real client IP. |
| `MONGO_URI` | **yes** | – | MongoDB connection string (Atlas or local). |
| `JWT_SECRET` | **yes** | – | Long random string used to sign tokens. |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime. |
| `CLIENT_URL` | no | `http://localhost:5173` | Allowed CORS origins, comma-separated, with no trailing slash. |
| `OPENROUTER_API_KEY` | **yes** for AI | – | OpenRouter API key. |
| `OPENROUTER_MODEL` | no | `nvidia/nemotron-3.5-lightning:free` | Primary model. |
| `OPENROUTER_FALLBACK_MODELS` | no | – | Comma-separated models tried in order if the primary fails. `.env.example` lists `nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free`. |

The free models on OpenRouter change often. If replies fail, pick a current model from https://openrouter.ai/models?q=free and update `OPENROUTER_MODEL`; no code change is needed.

### Client (`client/.env.local`, `client/.env.development`, or Vercel project settings)

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | **yes** for production builds | Base URL of the API, with no trailing slash. Vite builds it into the bundle, so it must be set **before** building. A production build without it stops with an error rather than quietly pointing at localhost. `npm run dev` falls back to `http://localhost:5000`. |

Docker Compose also reads `API_PORT` and `CLIENT_PORT` from the shell or a root `.env` file ([.env.example](.env.example)).

## API endpoints

Base URL: `http://localhost:5000` locally, or https://ai-support-agent-api-up9i.onrender.com in production.
All `/chat/*` routes need an `Authorization: Bearer <token>` header. Errors are returned as `{ "error": "message" }`.

| Method | Path | Auth | Body | Response |
|--------|------|------|------|----------|
| `GET` | `/` | No | – | `200 { name, status: "ok", health, endpoints }` |
| `GET` | `/health` | No | – | `200 { ok: true, uptime }` (used by Render's health check) |
| `GET` | `/status` | No | – | Same as `/health`. Some browser ad blockers block URLs containing `/health`, so open this one in a browser. |
| `POST` | `/auth/signup` | No | `{ email, password }` (password of at least 8 characters) | `201 { token, user }`; `400` invalid input; `409` email already in use |
| `POST` | `/auth/login` | No | `{ email, password }` | `200 { token, user }`; `400` missing or malformed input; `401` invalid credentials; `429` too many failed attempts |
| `GET` | `/auth/me` | Yes | – | `200 { user }` |
| `POST` | `/chat/send` | Yes | `{ message, conversationId? }` | `200 { conversationId, title, reply, messages }`; `404` if the conversation isn't yours |
| `GET` | `/chat/history` | Yes | – | `200 [ { id, title, updatedAt } ]`, newest first |
| `GET` | `/chat/history/:id` | Yes | – | `200 { id, title, createdAt, updatedAt, messages }`; `404` if missing or not yours |
| `DELETE` | `/chat/history/:id` | Yes | – | `204`; `404` if missing or not yours |

`user` is `{ id, email, createdAt }`. Leave out `conversationId` to start a new conversation. Rate-limited requests get `429`.

Example:

```bash
API=http://localhost:5000
TOKEN=$(curl -s -X POST $API/auth/signup -H 'Content-Type: application/json' \
  -d '{"email":"me@example.com","password":"password123"}' | jq -r .token)

curl -s -X POST $API/chat/send -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"message":"How do I reset my password?"}'

curl -s $API/chat/history -H "Authorization: Bearer $TOKEN"
```

## Deployment

The live app uses free tiers: **MongoDB Atlas** (database), **Render** (API) and **Vercel** (client).

1. **MongoDB Atlas:** create a free M0 cluster and a database user.
   - Under **Network Access**, allow `0.0.0.0/0`, because Render's IPs are not fixed.
   - Copy the connection string, and URL-encode any special characters in the password.
2. **API on Render:** **New → Blueprint**, then pick this repo. Render reads [render.yaml](render.yaml):
   - The service is created from `server/` (build command `npm ci --omit=dev`, start command `node src/index.js`, health check `/health`).
   - `JWT_SECRET` is generated automatically, and the model settings are filled in.
   - Render asks for the secrets: `MONGO_URI`, `OPENROUTER_API_KEY` and `CLIENT_URL`.
3. **Client on Vercel:** import the repo and set **Root Directory** to `client`.
   - Add the environment variable `VITE_API_URL=<Render URL>` as a *Config* variable, for Production and Preview.
   - [client/vercel.json](client/vercel.json) sets up the Vite build, sends every route to `index.html` so React Router links work, and adds cache and security headers.
4. **Connect them:** set `CLIENT_URL=<Vercel URL>` on Render, then redeploy. After changing `VITE_API_URL`, redeploy on Vercel as well.

## Known limitations

- **JWT in localStorage (a deliberate trade-off):** a successful XSS attack could read the token. That risk is reduced in three ways:
  - React escapes all output, and messages are rendered as plain text (no `dangerouslySetInnerHTML`).
  - A strict CSP blocks inline and third-party scripts.
  - Tokens expire after 7 days.

  An `httpOnly` cookie was considered but not used: the client (`*.vercel.app`) and API (`*.onrender.com`) are on different sites, so the cookie would have to be `SameSite=None` and would need CSRF protection. Browsers that block third-party cookies (Safari, and Chrome with that setting) would also break login. The production-grade fix is to serve the API from the same site (for example a Vercel rewrite from `/api/*` to Render, or a custom domain) and switch to an `httpOnly; Secure; SameSite=Lax` cookie.
- **Logout is client-side:** the token is deleted on the client but stays valid until it expires. Short-lived access tokens with refresh tokens, or a server-side denylist, would fix this.
- **Free AI models:** OpenRouter free models are rate-limited (about 50 requests a day on a key without credits), can be slow or busy, and are added and removed often. The fallback models reduce the impact, and failures show a friendly message instead of an error.
- **Render cold start:** the free instance sleeps when idle, so the first request can take 30–60 seconds.
- **No streaming:** replies arrive all at once; the typing indicator shows while the reply is being generated.
- **Rate limits are stored in memory** per instance and reset on restart. Running several instances would need a shared store such as Redis.
- **Conversation size:** messages are embedded in their conversation document. That suits chat-sized conversations, but a very long conversation would need messages in their own collection to stay under MongoDB's 16 MB document limit.

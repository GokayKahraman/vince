# Vince — Discord-like app

Monorepo: React (Vite + TypeScript) frontend + NestJS (Prisma + PostgreSQL + Socket.IO) backend.

## Structure

- `apps/api` — NestJS API, Prisma, WebSocket
- `apps/web` — React, Vite, Tailwind, shadcn/ui, Zustand, TanStack Query

## Prerequisites

- Node.js 20+
- PostgreSQL (or use Prisma Postgres / Docker)
- npm (or yarn/pnpm)

## Setup

### 1. Install dependencies (from repo root)

```bash
npm install
```

### 2. Backend (API)

```bash
cd apps/api
cp .env.example .env
# Edit .env: set DATABASE_URL and JWT_SECRET
npm run prisma:generate
# When PostgreSQL is running: npm run prisma:migrate
npm run dev
```

API runs at **http://localhost:3000** (NestJS default).

**Sprint 1 — Auth:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me` (Bearer token).

**Sprint 2 — Servers, Channels, Messages:**  
`POST/GET/PATCH/DELETE /servers`, `GET/POST /servers/:serverId/channels`, `PATCH/DELETE /channels/:id`, `GET/POST /channels/:channelId/messages`, `PATCH/DELETE /messages/:id`.  
Messages list: `?limit=&cursor=` (cursor-based pagination). All require JWT; only server members can access.

**Sprint 3 — WebSocket (Socket.IO):** Same origin as API (e.g. `http://localhost:3000`). Connect with JWT in `auth.token` or `Authorization: Bearer <token>`. Events: `channel:join` / `channel:leave` (payload: `{ channelId }`), `message:send` (payload: `{ channelId, content }`) → server broadcasts `message:new` with message; `typing:start` / `typing:stop` (payload: `{ channelId }`) → broadcast to other users in channel.

**Sprint 4 — Frontend shell:** React Router (`/login`, `/register`, `/channels/:serverId?/:channelId?`), Zustand (selected server/channel, sidebar), TanStack Query (useMe, useServers, useChannels, useMessages). Layout: server sidebar, channel list, main area; protected routes; login/register forms (basic).

### 3. Frontend (Web)

```bash
cd apps/web
cp .env.example .env
# Optional: set VITE_API_URL and VITE_WS_URL if different from default
npm run dev
```

Web runs at **http://localhost:5173** (Vite default).

### From root (with workspaces)

```bash
npm run dev:api   # start API
npm run dev:web   # start web (in another terminal)
```

## Sprint plan

- **Sprint 0** — Project scaffold (this setup)
- **Sprint 1** — DB schema + Auth
- **Sprint 2** — Servers, Channels, Messages API
- **Sprint 3** — WebSocket real-time
- **Sprint 4** — Frontend layout, state, routing
- **Sprint 5** — Channel view, message list (react-virtuoso)
- **Sprint 6** — Real-time on frontend
- **Sprint 7** — Forms, polish

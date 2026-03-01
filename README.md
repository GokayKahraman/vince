# Vince

Discord benzeri gerçek zamanlı sohbet uygulaması. Monorepo: React (Vite + TypeScript) frontend, NestJS (Prisma + PostgreSQL + Socket.IO) backend.

## Teknoloji Stack

| Katman   | Teknolojiler |
|----------|--------------|
| **Frontend** | React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Zustand, TanStack Query |
| **Backend**  | NestJS, Prisma, PostgreSQL, Socket.IO (WebSocket) |
| **Monorepo** | npm workspaces, concurrently |

## Proje Yapısı

```
Vince/
├── apps/
│   ├── api/    # NestJS API, Prisma, WebSocket
│   └── web/    # React SPA (Vite)
├── docs/
└── package.json
```

## Gereksinimler

- **Node.js** 20+
- **PostgreSQL** (yerel kurulum veya Prisma Postgres / Docker)
- **npm** (veya yarn/pnpm)

## Hızlı Başlangıç

### 1. Bağımlılıkları yükle (repo kökünden)

```bash
npm install
```

### 2. Ortam değişkenleri

**Backend (`apps/api`):**

- `apps/api` içinde `.env` oluşturun.
- Aşağıdaki değişkenleri tanımlayın:

  | Değişken      | Açıklama                    |
  |---------------|-----------------------------|
  | `DATABASE_URL` | PostgreSQL bağlantı URL'si  |
  | `JWT_SECRET`   | JWT imza için gizli anahtar |

**Frontend (`apps/web`):**

```bash
cd apps/web
cp .env.example .env
```

İsteğe bağlı: `VITE_API_URL` ve `VITE_WS_URL` (varsayılan: `http://localhost:3000`).

### 3. Veritabanı

```bash
cd apps/api
npm run prisma:generate
npm run prisma:migrate   # PostgreSQL çalışıyorken
```

### 4. Uygulamayı çalıştır

**Tek komutla (API + Web birlikte):**

```bash
npm start
```

**Veya ayrı terminallerde:**

```bash
npm run dev:api   # API → http://localhost:3000
npm run dev:web   # Web → http://localhost:5173
```

- **API:** http://localhost:3000  
- **Web:** http://localhost:5173  

## API Özeti

- **Auth:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me` (Bearer token)
- **Sunucular:** `POST/GET/PATCH/DELETE /servers`
- **Kanallar:** `GET/POST /servers/:serverId/channels`, `PATCH/DELETE /channels/:id`
- **Mesajlar:** `GET/POST /channels/:channelId/messages`, `PATCH/DELETE /messages/:id` (cursor: `?limit=&cursor=`)
- **Davetler:** Sunucu davet linki ile katılım

Tüm ilgili endpoint’ler JWT gerektirir; sadece sunucu üyeleri erişebilir.

## WebSocket (Socket.IO)

- Bağlantı: API ile aynı origin (örn. `http://localhost:3000`)
- Kimlik doğrulama: `auth.token` veya `Authorization: Bearer <token>`
- **Event’ler:** `channel:join` / `channel:leave` (`channelId`), `message:send` → `message:new`, `typing:start` / `typing:stop`

## Build

```bash
npm run build        # API + Web birlikte
npm run build:api    # Sadece API
npm run build:web    # Sadece Web
```

## Sprint Planı

| Sprint | İçerik |
|--------|--------|
| 0 | Proje iskeleti |
| 1 | Veritabanı şeması + Auth |
| 2 | Servers, Channels, Messages API |
| 3 | WebSocket gerçek zamanlı |
| 4 | Frontend layout, state, routing |
| 5 | Kanal görünümü, mesaj listesi (react-virtuoso) |
| 6 | Gerçek zamanlı entegrasyon (frontend) |
| 7 | Formlar ve son rötuşlar |

## Lisans

MIT

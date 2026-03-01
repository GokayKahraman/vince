# Sprint 0 — Code Review

## Genel durum

Sprint 0 hedefleri karşılanmış: monorepo, backend (NestJS + Prisma) ve frontend (Vite + React + Tailwind + shadcn) iskeleti kurulmuş, her iki uygulama çalışıyor.

---

## 1. Monorepo (kök)

| Konu | Durum | Not |
|------|--------|-----|
| `package.json` workspaces | OK | `apps/*`, `packages/*` tanımlı |
| Root scripts | OK | `dev:api`, `dev:web`, `build:api`, `build:web`, `build` |
| `.gitignore` | OK | `node_modules`, `dist`, `.env`, `*.log` |
| `packages/` | Boş | Sprint 2+ tip paylaşımı için kullanılacak |

**Öneri:** Windows’ta `.env` kopyalamak için `cp` yerine `copy .env.example .env` veya README’de “copy the file” ifadesi kullanılabilir.

---

## 2. Backend (`apps/api`)

### 2.1 Yapı ve konfigürasyon

- **NestJS 11** — Güncel, `main.ts` port `process.env.PORT ?? 3000` kullanıyor.
- **Prisma 7** — `prisma.config.ts` ile `DATABASE_URL` kullanılıyor; `dotenv/config` sadece Prisma CLI tarafında yükleniyor.
- **Paketler** — Planla uyumlu: `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io`, `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcrypt`, `class-validator`, `class-transformer`, `prisma`, `dotenv`.

### 2.2 Dikkat edilmesi gerekenler

1. **Env yükleme:** `main.ts` içinde `dotenv` veya `@nestjs/config` yok. Nest process’i ayağa kalkarken `process.env.PORT` / `DATABASE_URL` / `JWT_SECRET` okunacaksa Sprint 1’de şunlardan biri eklenmeli:
   - `main.ts` başında `import 'dotenv/config';` veya
   - `AppModule`’da `ConfigModule.forRoot()`.

2. **Prisma client yolu:** Şemada `output = "../generated/prisma"` var; client `apps/api/generated/prisma` altında üretiliyor. Sprint 1’de `PrismaService` yazarken:
   - Ya `import { PrismaClient } from '../generated/prisma'` (göreli path),
   - Ya da `tsconfig.json`’da `"paths": { "@prisma/client": ["./generated/prisma"] }` ile alias kullanılmalı.  
   Şu an `package.json`’da `@prisma/client` dependency’si var; Prisma 7 custom output kullandığı için bu paket runtime’da kullanılmayacak, sadece tipler için tutulabilir veya kaldırılıp sadece generated client kullanılabilir.

3. **Prisma şeması:** Henüz model yok; Sprint 1’de User, Server, Channel, Message vb. eklenecek. Şu anki haliyle `prisma migrate dev` çalışmaz (en az bir model gerekir).

### 2.3 Özet

- Script’ler (`dev`, `prisma:generate`, `prisma:migrate`) doğru.
- `.env.example` içeriği uygun (`DATABASE_URL`, `JWT_SECRET`).
- Sprint 1’de: env yükleme + Prisma client import yolu netleştirilmeli.

---

## 3. Frontend (`apps/web`)

### 3.1 Yapı ve konfigürasyon

- **Vite 7 + React 19 + TypeScript** — Güncel.
- **Tailwind v4** — `@tailwindcss/vite` ve `@import "tailwindcss"` doğru kullanılmış.
- **shadcn/ui** — `components.json` (new-york, neutral), `src/lib/utils.ts`, `src/index.css` içinde tema değişkenleri ve `@layer base` mevcut.
- **Alias** — `@/*` → `./src/*` hem `tsconfig.app.json` hem `vite.config.ts`’de tanımlı.
- **Paketler** — Planla uyumlu: `react-router-dom`, `@tanstack/react-query`, `zustand`, `socket.io-client`, `react-virtuoso`, `react-hook-form`, `@hookform/resolvers`, `zod` (+ shadcn bağımlılıkları).

### 3.2 Dikkat edilmesi gerekenler

1. **Vite + path:** `vite.config.ts`’te `path.resolve(__dirname, './src')` kullanılıyor. ESM’de `__dirname` bazen farklı davranabilir; sorun olmazsa dokunulmayabilir, olursa `import.meta.dirname` veya `fileURLToPath(import.meta.url)` düşünülebilir.

2. **App.tsx / App.css:** Hâlâ Vite boilerplate (logo, sayac, `App.css`). Sprint 4’te layout ve route’lara geçerken bu kaldırılıp tek giriş noktası `index.css` (Tailwind + shadcn) olarak bırakılabilir; `App.css` artık kullanılmayacaksa silinebilir.

3. **.env.example:** `VITE_API_URL` ve `VITE_WS_URL` tanımlı; frontend’in bu değişkenleri `import.meta.env.VITE_*` ile okuyacağı dokümante edilebilir (README veya kod içi yorum).

### 3.3 Özet

- Build ve dev server çalışıyor; Tailwind + shadcn entegrasyonu doğru.
- Sprint 4’te App.tsx sadeleştirilacak; istenirse `App.css` kaldırılabilir.

---

## 4. Ortak / dokümantasyon

- **README.md** — Kurulum, portlar ve sprint listesi açık.
- **apps/api/.env.example** — DATABASE_URL, JWT_SECRET.
- **apps/web/.env.example** — VITE_API_URL, VITE_WS_URL.

Eksik: Root’tan tek komutla her iki uygulamayı aynı anda başlatacak bir script yok (örn. `concurrently`). İsteğe bağlı eklenebilir.

---

## 5. Aksiyon listesi (isteğe bağlı)

| Öncelik | Ne | Nerede |
|--------|----|--------|
| Sprint 1 | Nest’te env yükleme (dotenv veya ConfigModule) | `apps/api/src/main.ts` veya `AppModule` |
| Sprint 1 | Prisma client import path (alias veya göreli path) | `apps/api/tsconfig.json` + `PrismaService` |
| Sprint 4 | Boilerplate kaldırma, sadece `index.css` | `apps/web/src/App.tsx`, `App.css` |
| Opsiyonel | Root’ta `dev` script (concurrently) | `package.json` |
| Opsiyonel | README’de Windows için .env kopyalama notu | `README.md` |

---

## Sonuç

Sprint 0 tamamlanmış sayılır. Tespit edilen noktalar çoğunlukla Sprint 1 ve Sprint 4’te doğal olarak çözülecek (env, Prisma kullanımı, layout). Şu an ek zorunlu değişiklik yok; istenirse yukarıdaki opsiyonel maddeler uygulanabilir.

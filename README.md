# StockGuard — Inventory Reservation System

A **production-grade multi-warehouse inventory reservation system** built with Next.js 15 App Router, TypeScript, Prisma, PostgreSQL, and Redis. Designed to prevent overselling under high concurrency.

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Next.js 15 App Router                         │
│                                                                       │
│  ┌──────────────┐   ┌────────────────────────────────────────────┐  │
│  │  Frontend    │   │              API Routes                     │  │
│  │              │   │                                            │  │
│  │  /           │   │  GET  /api/products                        │  │
│  │  (products)  │   │  GET  /api/warehouses                      │  │
│  │              │   │  POST /api/reservations                    │  │
│  │  /warehouses │   │  GET  /api/reservations/:id               │  │
│  │              │   │  POST /api/reservations/:id/confirm        │  │
│  │  /reserva-   │   │  POST /api/reservations/:id/release        │  │
│  │  tions/:id   │   │  GET  /api/cron/expire-reservations        │  │
│  └──────────────┘   └────────────────────────────────────────────┘  │
│         │                           │                                │
│  React Query                        │                                │
│  (live polling)                     │                                │
└─────────────────────────────────────┼────────────────────────────────┘
                                      │
              ┌───────────────────────┼────────────────────────┐
              │                       │                         │
    ┌─────────┴────────┐   ┌──────────┴──────────┐   ┌────────┴───────┐
    │   PostgreSQL      │   │    Upstash Redis      │   │  Vercel Cron  │
    │   (Supabase/Neon) │   │   (Distributed Lock)  │   │  (Expiry Job) │
    └──────────────────┘   └─────────────────────-┘   └───────────────┘
```

### Folder Structure

```
src/
├── app/
│   ├── layout.tsx                   # Root layout with nav + providers
│   ├── page.tsx                     # Product listing page
│   ├── warehouses/page.tsx          # Warehouse inventory dashboard
│   ├── reservations/[id]/page.tsx   # Checkout / reservation page
│   └── api/
│       ├── products/route.ts
│       ├── warehouses/route.ts
│       ├── reservations/
│       │   ├── route.ts             # POST create reservation
│       │   └── [id]/
│       │       ├── route.ts         # GET reservation
│       │       ├── confirm/route.ts # POST confirm
│       │       └── release/route.ts # POST release
│       └── cron/
│           └── expire-reservations/route.ts
├── components/
│   ├── providers/query-provider.tsx
│   ├── product-card.tsx
│   ├── reserve-dialog.tsx
│   ├── countdown-timer.tsx
│   └── ui/                          # shadcn/ui components
├── hooks/
│   ├── use-reservations.ts          # React Query hooks
│   └── use-countdown.ts             # Live countdown timer
├── lib/
│   ├── prisma.ts                    # Prisma singleton
│   ├── redis.ts                     # Upstash Redis singleton
│   ├── redis-lock.ts                # Distributed lock utility
│   ├── validations.ts               # Zod schemas + TypeScript types
│   └── errors.ts                    # Typed error classes
└── services/
    ├── reservation.service.ts       # Core business logic
    └── idempotency.service.ts       # Idempotency-Key support
```

---

## 🔒 Concurrency Strategy

This is the **core requirement** of the system. Two users must never both successfully reserve the last unit simultaneously.

### Dual-Layer Protection

#### Layer 1: Redis Distributed Lock (Outer Layer)

Before entering the database transaction, we acquire a Redis lock keyed on `lock:inventory:{productId}:{warehouseId}`:

```typescript
await withLock(`inventory:${productId}:${warehouseId}`, async () => {
  // Only ONE process can be here at a time
  return await prisma.$transaction(async (tx) => { ... });
});
```

- Uses `SET NX EX` (atomic set-if-not-exists with TTL)
- Lock release uses a Lua script to atomically check-and-delete (prevents releasing another process's lock)
- If lock cannot be acquired → HTTP 503 (retry)
- Lock TTL: 5 seconds (prevents deadlocks if process crashes)

#### Layer 2: Database Transaction + SELECT FOR UPDATE (Inner Layer)

Inside the transaction, we lock the inventory row at the database level:

```sql
SELECT id, "totalUnits", "reservedUnits"
FROM inventory
WHERE "productId" = $1 AND "warehouseId" = $2
FOR UPDATE
```

- PostgreSQL row-level exclusive lock
- Prevents other DB connections from reading stale values
- If Redis lock failed (e.g., Redis is down), DB lock still prevents race conditions
- Transaction rolled back if stock insufficient → HTTP 409

### Race Condition Scenario

```
User A                          User B
  |                               |
  |── acquireLock() ──────────✓  |
  |                               |── acquireLock() ──── ✗ (locked)
  |── BEGIN TRANSACTION           |                        (returns 503)
  |── SELECT * FOR UPDATE         |
  |── check stock: 1 unit ✓      |
  |── UPDATE reservedUnits += 1  |
  |── INSERT reservation          |
  |── COMMIT                      |
  |── releaseLock()               |
  |── HTTP 201 ✓                  |── retry → stock=0 → HTTP 409
```

---

## ⏱️ Expiry Strategy

Reservations expire after **10 minutes** (configurable via `RESERVATION_TTL_MINUTES`).

### Expiry Worker (`/api/cron/expire-reservations`)

Called every minute by **Vercel Cron Jobs** (configured in `vercel.json`).

```
Every 1 minute:
1. Find all reservations WHERE status='pending' AND expiresAt < NOW()
2. For each expired reservation:
   a. BEGIN TRANSACTION
   b. SELECT status FOR UPDATE (prevent double-processing)
   c. If still 'pending': decrement reservedUnits, mark status='expired'
   d. COMMIT
3. Return count of expired reservations
```

The `FOR UPDATE` in the worker loop prevents two simultaneous cron invocations from double-expiring the same reservation.

**Security**: The cron endpoint is protected by `Authorization: Bearer {CRON_SECRET}` header. Vercel automatically sets this in production.

---

## 🔑 Idempotency

All mutating endpoints support the `Idempotency-Key` header (UUID):

```http
POST /api/reservations
Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
```

- First request: executes and stores result in `IdempotencyRecord` table
- Duplicate request with same key: returns original response without re-executing
- Response includes `X-Idempotency-Replayed: true` header on replays
- Protects against network retries creating duplicate orders

---

## 🚀 Local Setup

### Prerequisites

- Node.js 20+
- A PostgreSQL database (Supabase or Neon recommended)
- An Upstash Redis database

### 1. Clone and Install

```bash
cd inventory-reservation
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
DATABASE_URL="postgresql://..."
UPSTASH_REDIS_REST_URL="https://..."
UPSTASH_REDIS_REST_TOKEN="..."
CRON_SECRET="your-secret-here"
```

### 3. Run Database Migrations

```bash
npm run db:migrate
```

### 4. Seed the Database

```bash
npm run db:seed
```

This creates:
- 3 warehouses (Mumbai, Delhi, Bengaluru)
- 8 products with varying stock levels
- Some intentionally scarce items for concurrency testing

### 5. Start Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

---

## 🌍 Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string (with `?sslmode=require` for cloud) |
| `UPSTASH_REDIS_REST_URL` | ✅ | Upstash Redis REST endpoint URL |
| `UPSTASH_REDIS_REST_TOKEN` | ✅ | Upstash Redis REST auth token |
| `CRON_SECRET` | ✅ | Secret for authenticating cron job requests |
| `NEXT_PUBLIC_APP_URL` | ⚪ | App public URL (default: `http://localhost:3000`) |
| `RESERVATION_TTL_MINUTES` | ⚪ | Hold duration in minutes (default: `10`) |

---

## 📦 Deployment Guide

### Supabase (Database)

1. Create project at [supabase.com](https://supabase.com)
2. Go to **Settings → Database → Connection String**
3. Select **Transaction mode** (port 6543) for Prisma compatibility
4. Copy the URI to `DATABASE_URL`

### Neon (Alternative Database)

1. Create project at [neon.tech](https://neon.tech)
2. Copy the connection string from Dashboard
3. Append `?sslmode=require&pgbouncer=true` for connection pooling

### Upstash Redis

1. Create database at [console.upstash.com](https://console.upstash.com)
2. Go to database → **REST API** section
3. Copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`

### Vercel (App)

1. Push code to GitHub
2. Import project at [vercel.com](https://vercel.com)
3. Add all environment variables in Project Settings
4. Deploy — cron jobs are automatically configured from `vercel.json`
5. Run migrations: `npx prisma migrate deploy`

---

## 📡 API Reference

### `GET /api/products`

Returns all products with warehouse inventory.

**Response:**
```json
{
  "data": [{
    "id": "...",
    "name": "Wireless Headphones",
    "sku": "AUDIO-WNC-001",
    "inventory": [{
      "warehouseId": "...",
      "totalUnits": 50,
      "reservedUnits": 5,
      "availableUnits": 45,
      "warehouse": { "id": "...", "name": "Mumbai Central Hub" }
    }]
  }]
}
```

### `POST /api/reservations`

Creates a reservation. Atomic under concurrency.

**Request:**
```json
{ "productId": "...", "warehouseId": "...", "quantity": 2 }
```

**Headers:** `Idempotency-Key: <uuid>`

**Responses:**
- `201` — Reservation created
- `400` — Validation error
- `409` — Insufficient stock
- `503` — Lock contention (retry)

### `POST /api/reservations/:id/confirm`

Confirms reservation after payment.

- Decrements `totalUnits` permanently
- Decrements `reservedUnits`
- `410` if reservation has expired

### `POST /api/reservations/:id/release`

Cancels a pending reservation.

- Decrements `reservedUnits` only
- `422` if not in `pending` status

---

## ⚖️ Tradeoffs

### Redis Lock vs. DB-Only Locking

| Approach | Pros | Cons |
|---|---|---|
| Redis + DB (chosen) | Fast, low DB lock contention | Requires Redis infrastructure |
| DB SELECT FOR UPDATE only | No extra infra | DB connections held during whole transaction |
| Optimistic locking | No locks needed | Requires retry logic, worse UX under contention |

### Polling vs. WebSockets

We use React Query's `refetchInterval` (every 15s) rather than WebSockets. Tradeoffs:

- ✅ Simple to implement, no persistent connections
- ✅ Works with serverless (Vercel)
- ❌ 15s delay before stock updates are visible
- ❌ More API calls under load

For real-time requirements, consider Supabase Realtime or Ably.

### Cron Expiry vs. Redis TTL Expiry

We use Vercel Cron (polling DB) rather than Redis key expiry callbacks. This ensures:

- ✅ Stock is always released even if Redis is unavailable
- ✅ Audit trail maintained in DB
- ❌ 1-minute delay between expiry and release

---

## 🔮 Future Improvements

1. **Webhook notifications** — Notify customers when reservation expires
2. **WebSocket live updates** — Replace polling with Supabase Realtime
3. **Reservation queue** — Allow customers to join a waitlist when out of stock
4. **Multi-item reservations** — Checkout cart with multiple products/warehouses
5. **Admin dashboard** — Real-time monitoring of reservation pressure per warehouse
6. **Redlock algorithm** — Multi-node Redis consensus for distributed deployments
7. **Inventory forecasting** — Predict stockouts based on reservation velocity
8. **Payment integration** — Connect confirm flow to Stripe/Razorpay webhooks

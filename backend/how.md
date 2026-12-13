# Implementation Notes – Phase 2 and Phase 3

## What was implemented
- Phase 2 auth: user registration, login, JWT auth middleware, role-based authorization, dev admin seeding.
- Phase 3 events: create/list/search/update/delete events and add-seats (admin-protected mutations).
- Centralized error handling, Zod validation, and consistent JSON response shapes.

## Architecture (layers)
`Routes -> Controllers -> Services -> Repository Interfaces -> In-memory Implementations`

- `src/routes/*` bind HTTP + middleware/validation to controller methods.
- `src/controllers/*` are thin: parse request input, call services, shape responses.
- `src/services/*` hold business rules (uniqueness, date/seat rules, auth/password checks).
- `src/repositories/interfaces/*` define data-access contracts (`IUserRepository`, `IEventRepository`).
- `src/repositories/implementations/*` provide `InMemory*Repository` Map-based storage.
- `src/middleware/*` handles JWT auth, role checks, validation, and errors.

## OOP, SOLID, DI
- **S (SRP):** each class has one role (e.g., `AuthService` auth logic, `EventService` event rules, repos only persistence).
- **O (OCP):** new storage (e.g., Prisma/Postgres) can be added as another repository implementation without changing services/controllers.
- **L (LSP):** any `IUserRepository`/`IEventRepository` implementation is swappable.
- **I (ISP):** small, focused repository interfaces.
- **D (DIP):** services/controllers depend on abstractions; concrete repos are injected.
- **DI:** `src/container/container.ts` composes shared singletons (repos, services, controllers). `server.ts` uses the container; tests build isolated containers.

## In-memory database simulation
- `Map` stores keyed by id plus secondary indexes (email, eventCode) for lookups.
- Repositories return copies to avoid external mutation.
- The container holds shared repository instances, so data persists across requests for the lifetime of the server process.
- **Limitation:** data resets on server restart and is not shared across processes. This is for development/testing only.

## API endpoints (Phase 2/3)
- `POST /api/auth/register` – register USER (validates, unique email, bcrypt hash).
- `POST /api/auth/login` – login, returns JWT + safe user.
- `GET /api/events` – list upcoming events (paginated).
- `GET /api/events/search` – filter by name/venue/category/date range/price range (paginated).
- `GET /api/events/:id` – get event by id.
- `POST /api/events` – create event (ADMIN, JWT required).
- `PUT /api/events/:id` – update event (ADMIN).
- `DELETE /api/events/:id` – delete event (ADMIN).
- `POST /api/events/:id/add-seats` – add seats (ADMIN).
- `GET /health` – health check.

Auth: `Authorization: Bearer <token>`. Admin is seeded on startup from env (no public admin registration).

## Phase 4 – Booking Management

### Booking entity & repository
- `Booking` (`src/entities/Booking.ts`): `id, userId, eventId, tickets, totalPrice, status (CONFIRMED|CANCELLED), bookedAt, cancelledAt`.
- `IBookingRepository` (`src/repositories/interfaces/IBookingRepository.ts`) exposes domain ops (create/findById/findByUserId/findByEventId/findAll/update/clear); no Map leakage.
- `InMemoryBookingRepository` (`src/repositories/implementations/InMemoryBookingRepository.ts`) stores bookings in a `Map`, returns copies, same conventions as user/event repos. Registered as a shared singleton in the container.

### Booking & cancellation workflows
- **Book** (`POST /api/events/:id/book`, auth required): validate positive-integer tickets (Zod) → verify user & event exist → reject started events → check availability → compute `totalPrice = ticketPrice * tickets` (captured at booking time) → decrement `availableSeats` → create CONFIRMED booking. On create failure, seats are rolled back.
- **My bookings** (`GET /api/bookings/me`, auth required): returns only the caller's bookings (paginated) enriched with event info; no passwords/internal details.
- **Cancel** (`POST /api/bookings/:id/cancel`, auth required): verify booking exists & owned by caller → reject if already CANCELLED or event started/missing → restore exact ticket count to `availableSeats` (guarded against exceeding `totalSeats`) → mark CANCELLED + set `cancelledAt`. On update failure, seat restoration is rolled back.

### Seat availability, atomicity & concurrency
- Multi-repo booking/cancel operations run through `IOperationCoordinator` (`InMemoryOperationCoordinator`, a promise-queue serializer) injected into `BookingService`, making check-then-update atomic from the app's perspective and preventing oversell under concurrent requests.
- The coordinator is isolated behind an interface so a real DB-transaction coordinator can replace it later; services/controllers stay unchanged.

### New API endpoints
- `POST /api/events/:id/book` – book tickets (authenticated). Body: `{ "tickets": number }`.
- `GET /api/bookings/me` – my bookings (authenticated, paginated).
- `POST /api/bookings/:id/cancel` – cancel own booking (authenticated).

### Tests (written; not executed per request)
- `tests/unit/bookingService.test.ts` – booking/cancel rules, price preservation, invalid qty, oversell, concurrency, rollback/guard cases.
- `tests/integration/bookings.test.ts` – auth/validation/success/failure for book, my-bookings, cancel, and concurrent oversell via Supertest.

### Limitations
- In-memory only: data resets on restart, no real DB transactions/row locks, single-process only. The coordinator serializes in-process; a real DB must enforce atomicity (transactions/locks).

## Run / verify
```bash
cd backend
npm install
npm run typecheck   # TypeScript check
npm run dev         # start API (tsx watch)
npm run build       # compile
npm run start       # run compiled dist
```
Tests (Vitest + Supertest) exist under `backend/tests/` (`npm run test`), not executed per request.

## Swapping to PostgreSQL/Prisma
- Implement `PrismaUserRepository`/`PrismaEventRepository`/`PrismaBookingRepository` conforming to the same interfaces, wire them in `container.ts` (or a factory based on env), and replace `InMemoryOperationCoordinator` with a DB-transaction coordinator. Services, controllers, routes, and validation remain unchanged.

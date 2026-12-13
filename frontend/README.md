# Frontend (EventBook)

## Run
1. Start backend (from repo root):
   - `cd backend`
   - `npm run dev` (API: http://localhost:3000)
2. Start frontend:
   - `cd frontend`
   - `npm run dev` (UI: http://localhost:5173)

You can also run from `frontend/apps/web` with `npm run dev`.

The Vite dev server proxies `/api` and `/health` to `http://localhost:3000`, so the UI works without extra CORS setup.

## My AI Usage

### Tool
OpenCode running DeepSeek.

### Usage
I used AI assistance for repository implementation (interfaces plus in-memory and Prisma implementations), Prisma schema and client integration, transaction/concurrency handling for booking and cancellation, generation of unit and integration tests, debugging failures, and writing documentation.

### Reflection
AI accelerated development by scaffolding the layered architecture, generating the Prisma repositories and transaction coordinator, and producing initial test suites and docs quickly. I reviewed everything it produced and manually adjusted the parts where correctness mattered most: booking/cancel seat accounting and rollback behavior, the atomicity/oversell guard in the transaction coordinator, repository-to-service interfaces, auth and validation rules, and the seeded admin flow. I verified correctness by running the TypeScript checks, unit and integration tests (including concurrent-booking oversell cases), and by exercising real booking and cancellation workflows end to end against the running API and UI.

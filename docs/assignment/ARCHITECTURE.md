# Architecture

> Written for the first version, in July 2026. Docly has since been rebuilt: see the [README](../../README.md).

## Overview

Docly is a conventional two-tier web app: a React SPA talking to a REST API over JSON, backed by a single SQLite file. There's no real-time layer, no queue, no external services — the goal was a small, legible system that's easy for a reviewer to trace end-to-end in one sitting.

```
┌─────────────┐        HTTPS / JSON        ┌──────────────┐        SQL         ┌─────────────┐
│   React SPA │ ───────────────────────▶  │ Express API  │ ─────────────────▶ │   SQLite    │
│ (Vite, TS-  │ ◀─────────────────────── │  (Node.js)   │ ◀───────────────── │ (app.db)    │
│  free JS)   │                            └──────────────┘                     └─────────────┘
└─────────────┘
```

- The client holds no business logic beyond form validation and TipTap state; every authorization decision (owner vs. shared vs. unauthorized) is enforced server-side.
- The API is stateless per request — the "session" is just a `x-user-id` header the client attaches from `localStorage`, checked against the `users` table on every request in `middleware/auth.js`.

## Request flow (example: saving a document)

1. TipTap fires `onUpdate` → `useAutosave` hook schedules a save 5s out (debounced).
2. `PUT /documents/:id` is sent with `{ title, contentJson }` and the `x-user-id` header.
3. `requireAuth` middleware resolves the user; `documentController.updateDocument` loads the row, calls `assertCanEdit` (owner, or shared with `permission = 'edit'`), then updates `title`, `content_json`, and `updated_at`.
4. Response returns the new `updatedAt`, which drives the "Saved Xs ago" indicator.

## Why SQLite

- **Zero infrastructure.** The assignment is scoped to a single evaluator running `npm install && npm run dev` — SQLite needs no server process, no connection string, no Docker Compose. `better-sqlite3` is synchronous, which keeps controller code simple (no `await` noise around every query) and is plenty fast for a document-count in the hundreds/thousands.
- **Tradeoff:** SQLite doesn't horizontally scale writes and needs a persistent volume in most PaaS environments (see README's Render note) — acceptable for a take-home, not a choice I'd defend for a multi-tenant SaaS with concurrent writers at scale. A managed Postgres would be the natural next step.

## Why TipTap

- TipTap is a headless, ProseMirror-based editor — it gives structured JSON output (rather than raw HTML) which is easy to store, diff, and re-render deterministically, and its extension model maps cleanly onto the required toolbar (Bold/Italic/Underline/Heading/Lists/Undo/Redo) without pulling in a heavier editor framework.
- Storing TipTap's native JSON schema (instead of converting to/from HTML or Markdown) avoids a lossy round-trip: what's saved is exactly what the editor will re-render.

## Why mocked authentication

- The brief explicitly rules out OAuth and JWT refresh flows and asks for seeded users. Real auth (password reset flows, session expiry, CSRF protection, refresh-token rotation) is a substantial project on its own and orthogonal to what's being evaluated here (CRUD design, editor integration, sharing logic, code organization).
- Passwords are still bcrypt-hashed at rest (not plaintext) as a baseline hygiene practice, even though the transport mechanism (`x-user-id` header, no signed token) is intentionally minimal and would need to become a real session/JWT scheme before this could go to production.

## Data model

```
users(id, name, email UNIQUE, password[bcrypt])
documents(id, title, content_json[TEXT], owner_id → users.id, created_at, updated_at)
shares(id, document_id → documents.id, user_id → users.id, permission, UNIQUE(document_id, user_id))
```

`shares` is a plain join table with a `UNIQUE(document_id, user_id)` constraint, which is what makes "cannot share twice" a database-level guarantee rather than just an application check (the app also checks first, to return a clean 409 instead of a raw constraint error).

## Frontend structure

- **`services/`** is the only place that knows about HTTP — `api.js` holds the axios instance (with an interceptor that attaches `x-user-id` and normalizes error messages), and `authService.js` / `documentService.js` expose typed-by-convention functions the rest of the app calls.
- **`context/AuthContext.jsx`** is the single source of truth for "who's logged in," persisted to `localStorage` and rehydrated on load.
- **`hooks/useAutosave.js`** is a small, reusable debounce/status state machine (`idle → pending → saving → saved/error`) — the Editor page owns *what* to save, the hook owns *when*.
- Components are split by responsibility rather than by page: `DocumentCard`, `Modal` (+ `RenameModal`/`ShareModal`/`ConfirmDialog` built on top of it), `Toolbar`, `Header`, `EmptyState`, `Spinner`, `UploadButton` are all reused across Dashboard and Editor where relevant.

## Tradeoffs & things deliberately left out

- **No WebSockets / real-time collaboration** — out of scope per the brief; autosave + manual save is last-write-wins.
- **No image uploads, no comments, no folders** — explicitly excluded by the assignment to keep the surface area shippable in the time box.
- **Single `permission` value (`edit`) on shares** — the schema anticipates view-only shares (there's already a `permission` column), but the sharing workflow described in the brief doesn't ask for a permission picker, so the UI doesn't expose one yet.
- **In-memory/localStorage session, not signed tokens** — acceptable given the "no JWT refresh" instruction, but the auth middleware is written so that swapping in real session verification is a one-file change (`middleware/auth.js`).

## Future improvements

1. Replace the `x-user-id` header scheme with real signed sessions (JWT or server sessions) once "real" auth is in scope.
2. Move from SQLite to Postgres for multi-instance deployments, and add a migration tool (e.g. `node-pg-migrate`) instead of a single `schema.sql`.
3. Add optimistic concurrency (a `version` column, or ETag-style checks) so two editors of the same document get a conflict warning instead of silent overwrite.
4. Expand sharing to support `view`-only permission end-to-end (already schema-ready) with a permission selector in `ShareModal`.
5. Add WebSocket-based presence/live cursors as a genuine real-time collaboration layer, if that scope is ever added back in.
6. Paginate `/documents` and add search/sort once document counts grow past a single screen.

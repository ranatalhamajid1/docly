# Docly — Collaborative Document Editor

A lightweight, Google Docs–inspired document editor built as a full-stack take-home assignment. Users can create rich-text documents, format them with a TipTap-powered toolbar, import `.txt`/`.md` files, and share documents with other seeded users.

> Live demo: https://docly-sable.vercel.app
> Walkthrough video: https://drive.google.com/file/d/1tlLXNyKyhDHt1BSl1pqhzUbhJnHzbTx2/view?usp=sharing

---

## Features

- **Authentication** — lightweight, mocked login against seeded users (no OAuth, no JWT refresh flow).
- **Dashboard** — separate "Owned by you" and "Shared with you" sections, each document card shows title, owner, last-updated time, and quick actions.
- **Rich text editor (TipTap)** — bold, italic, underline, headings (H1–H3), bullet/numbered lists, undo/redo, editable title, autosave indicator, and a manual Save button.
- **File import** — upload a `.txt` or `.md` file and it's parsed into a new document (headings and lists are recognized); any other file type is rejected with a clear error.
- **Sharing** — the owner shares a document by email; the backend verifies the user exists before granting access. Shared users can view and edit, but cannot delete, rename, or re-share.
- **Persistence** — SQLite via `better-sqlite3`; documents are stored as TipTap JSON and survive a refresh/restart.
- **Autosave** — changes save automatically 5 seconds after the last edit, with a live "Saved / Saving… / Unsaved changes" indicator, in addition to `Ctrl+S` / the Save button.

## Tech stack

**Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Axios, TipTap
**Backend:** Node.js, Express, SQLite (`better-sqlite3`), Multer, CORS, bcryptjs
**Testing:** Vitest + Supertest

## Project structure

```
collab-docs/
├── client/                  # React frontend
│   └── src/
│       ├── components/      # Reusable UI (cards, modals, toolbar, header, ...)
│       ├── pages/           # Login, Dashboard, Editor
│       ├── layouts/         # (reserved for shared page layouts)
│       ├── hooks/           # useAuth, useAutosave
│       ├── services/        # axios instance + API calls
│       ├── context/         # AuthContext
│       └── utils/           # formatDate, etc.
└── server/                  # Express backend
    ├── routes/               # authRoutes, documentRoutes, uploadRoutes
    ├── controllers/          # authController, documentController, uploadController
    ├── middleware/           # auth, upload (multer), errorHandler
    ├── database/             # schema.sql, db.js, seed.js
    ├── utils/                # textToTiptap.js (markdown/txt → TipTap JSON)
    ├── uploads/               # temp storage for uploaded files (cleared after import)
    └── tests/                 # Vitest + Supertest tests
```

## Installation & running locally

You need Node.js 18+ installed. The backend and frontend run as two separate processes.

### 1. Backend

```bash
cd server
npm install
npm run dev
```

The server starts on **http://localhost:4000**. On first boot it automatically creates the SQLite database and seeds it — no manual seed step required. If you ever want to reseed by hand:

```bash
npm run seed
```

### 2. Frontend

In a second terminal:

```bash
cd client
npm install
npm run dev
```

The app starts on **http://localhost:5173**. The Vite dev server proxies any request to `/api/*` to `http://localhost:4000`, so the frontend and backend talk to each other with zero extra configuration.

Open http://localhost:5173 and log in with one of the seed users below.

## Seed users

| Email | Password |
|---|---|
| `talha@test.com` | `123456` |
| `reviewer@test.com` | `123456` |

Passwords are stored bcrypt-hashed in SQLite; these are the plaintext values used to log in.

## Environment variables

**server/.env** *(optional — see `server/.env.example`)*
```
PORT=4000
```

**client/.env** *(optional — see `client/.env.example`)*
```
# Leave empty for local dev (uses the Vite proxy).
# Set to your deployed backend URL in production, e.g.:
VITE_API_URL=https://your-backend.onrender.com
```

## Database setup

No manual setup needed. `better-sqlite3` creates `server/database/app.db` on first run and applies `schema.sql` (idempotent, uses `CREATE TABLE IF NOT EXISTS`). `index.js` also auto-runs the seed script the first time it detects an empty `users` table.

Tables: `users`, `documents` (stores TipTap content as JSON text), `shares` (join table linking a document to a user it's been shared with).

## Running tests

```bash
cd server
npm test
```

This runs Vitest + Supertest against a disposable test database (the real `app.db` is backed up and restored automatically), covering document creation and share-validation rules (rejecting shares to unknown emails and duplicate shares).

## Deployment

**Frontend → Vercel**
1. Import the `client/` directory as the project root.
2. Build command: `npm run build`, output directory: `dist`.
3. Set the `VITE_API_URL` environment variable to your deployed backend URL.

**Backend → Render**
1. Create a new Web Service pointing at the `server/` directory.
2. Build command: `npm install`, start command: `npm run dev` (or `npm start`).
3. Because SQLite is file-based, use a Render **persistent disk** mounted at `server/database` if you need data to survive deploys/restarts — otherwise each deploy starts from a fresh, auto-seeded database.

## Known limitations

- **Mocked authentication** — no OAuth, no password reset, no JWT/refresh tokens; the current user is trusted client-side via a `x-user-id` header. This is intentional per the assignment scope and is **not** production-grade auth.
- **No real-time collaboration** — two people editing the same document simultaneously will silently overwrite each other's autosave (last write wins). Out of scope per the assignment brief.
- **SQLite on ephemeral disks** — without a persistent disk on the host, data resets on redeploy.
- **Sharing permission is fixed at "edit"** — the schema supports a `permission` column for future view-only shares, but the current UI/flow always grants edit access, matching the assignment's described capabilities.
- **Minimal markdown import** — `.md` import recognizes headings, bullet lists, and numbered lists only; it isn't a full CommonMark parser.
- **No pagination** — the dashboard loads all owned/shared documents at once; fine for demo-scale data, would need pagination at real scale.

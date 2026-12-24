# Submission Checklist

> Written for the first version, in July 2026. Docly has since been rebuilt: see the [README](../../README.md).

Project: **Docly — Collaborative Document Editor**

- [x] **Source Code** — complete backend (`server/`) and frontend (`client/`), runs immediately after `npm install && npm run dev` in each directory.
- [x] **README** — see [`README.md`](./README.md): overview, features, tech stack, installation, environment variables, database setup, running locally, deployment, seed users, known limitations.
- [x] **Architecture** — see [`ARCHITECTURE.md`](./ARCHITECTURE.md): system diagram, request flow, data model, tradeoffs, and rationale for SQLite / TipTap / mocked auth.
- [x] **AI Workflow** — see [`AI_WORKFLOW.md`](./AI_WORKFLOW.md): tools used, where AI accelerated development, what was modified, how correctness was verified.
- [x] **Tests** — `server/tests/documents.test.js` (Vitest + Supertest), 4 passing tests covering document creation and share validation. Run with `cd server && npm test`.
- [x] **Deployment URL** — https://docly-sable.vercel.app
- [x] **Deployment URL (API)** — https://docly-qe0s.onrender.com
- [x] **Video URL** — https://drive.google.com/file/d/1tlLXNyKyhDHt1BSl1pqhzUbhJnHzbTx2/view?usp=sharing
- [x] **Seed users**

  | Email | Password |
  |---|---|
  | `talha@test.com` | `123456` |
  | `reviewer@test.com` | `123456` |

## Quick verification steps for reviewers

```bash
# Backend
cd server
npm install
npm run dev        # http://localhost:4000, auto-seeds on first run

# Frontend (separate terminal)
cd client
npm install
npm run dev         # http://localhost:5173

# Tests
cd server
npm test
```

Then open http://localhost:5173, log in with either seed user, create a document, format it, import a `.md`/`.txt` file, and share a document with the other seed user's email.

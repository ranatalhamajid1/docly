# AI Workflow

> Written for the first version, in July 2026. Docly has since been rebuilt: see the [README](../../README.md).

## AI tools used

- **Claude** (Anthropic) was used as the primary pair-programmer for this entire assignment — generating the initial backend and frontend scaffolding, iterating on the data model, writing the TipTap integration, and drafting this documentation set.

## Where AI accelerated development

- **Boilerplate & scaffolding** — project structure (routes/controllers/middleware split on the backend; components/pages/services/hooks on the frontend), Express app wiring, Vite/Tailwind v4 configuration, and the SQLite schema were generated directly from the spec, which is normally the slowest, most mechanical part of starting a full-stack project.
- **CRUD + auth boilerplate** — the repetitive parts (owner/shared authorization checks on every document route, consistent error-response shaping via a shared `ApiError`/`asyncHandler` pattern, the axios interceptor that injects the auth header and normalizes error messages) were generated in one pass rather than hand-written per-route.
- **TipTap wiring** — turning the assignment's toolbar requirements (Bold/Italic/Underline/Heading/Lists/Undo/Redo) into a working `useEditor` config with the right extensions (`StarterKit`, `Underline`, `Placeholder`) and a toolbar component was generated end-to-end and then adjusted for the visual design system.
- **Text → TipTap JSON converter** — the `.txt`/`.md` import parser (`server/utils/textToTiptap.js`) that recognizes headings/bullets/numbered lists was generated and then verified against real sample input.
- **Test scaffolding** — the Vitest/Supertest setup (including the somewhat fiddly bit of isolating a disposable test database from the real `app.db`) was drafted by AI and then fixed once (see below) after a real test run exposed a bug in the approach.

## What AI-generated code was modified

- **Test database swap timing bug.** The first draft of `server/tests/documents.test.js` copied the test database into place inside a `beforeAll()` hook, but the app (and its SQLite connection) was imported via a top-level `await import("../app.js")` that ran *before* `beforeAll` — so the app opened the real dev database instead of the test one. Running the suite surfaced this immediately (tests failed/used wrong data), and the fix was to move the file-swap logic to run synchronously before the dynamic `import`, so `db.js` opens the correct file. This was caught by actually running `npm test`, not by inspection.
- **`app.js` route mounting bug.** The AI's first draft mounted the auth router at `app.use("/login", authRoutes)` while the router itself also defined `router.post("/login", ...)`, which would have produced `/login/login` instead of `/login`. This was caught by re-reading the route composition before the first server boot and corrected to `app.use("/", authRoutes)`.
- **Multer version.** The initial dependency list pinned `multer@1.4.5-lts.1`; `npm install` surfaced an active deprecation/vulnerability warning for Multer 1.x, so the dependency was bumped to `multer@^2.0.1` and reinstalled clean.
- **Dead validation branch.** `createDocument`'s first draft defaulted a missing title to `"Untitled Document"` *before* the "title is required" check ran, which meant that check could never actually fire — an empty-string title silently became the default instead of returning a 400. Caught on a later code-quality re-read (the assignment explicitly calls out "no dead code"), and fixed to only default when the title is genuinely omitted, while an explicitly-sent blank title is now rejected. Verified with three curl calls (omitted title → defaults, whitespace-only title → 400, real title → 201).
- **Design system pass.** The first-pass visual styling leaned on generic Tailwind defaults; it was deliberately revised to a specific palette (indigo accent, warm-neutral canvas, Sora/Inter type pairing) and custom SVG iconography instead of an icon library, so the UI reads as a designed product rather than an unstyled scaffold.

## How correctness was verified

- **Automated tests.** `cd server && npx vitest run` — 4/4 tests pass, covering document creation (authenticated and unauthenticated) and share validation (unknown email → 404, duplicate share → 409).
- **Manual API smoke test.** Every endpoint was exercised directly with `curl` against a freshly seeded database in a single scripted session: health check, login (success and failure), list/create/get/update documents, share, and both a valid `.md` upload and a rejected `.exe` upload — all responses were inspected for correct status codes and payload shape.
- **Full-stack integration check.** Both the backend (`:4000`) and the Vite dev server (`:5173`) were run simultaneously, and a login request was sent through the frontend's `/api` proxy to confirm the proxy configuration (`vite.config.js`) correctly forwards to Express and strips the `/api` prefix.
- **Production build.** `npm run build` on the client was run to confirm there are no compile-time errors and that the custom Tailwind v4 theme tokens (`bg-canvas`, `text-accent`, `font-display`, etc.) are actually present in the generated CSS output — not just referenced in JSX.
- **Fresh-boot check.** The database file was deleted and the server restarted to confirm the auto-seed path (`index.js` → `autoSeedIfEmpty`) creates and seeds the database correctly on a first run, matching the "runs immediately after `npm install && npm run dev`" requirement.

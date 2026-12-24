# Docly

Write on the same page as someone else, at the same time, each in your own colour. Then replay the page to see who wrote what, with every deleted word still there.

**Live:** https://docly-sable.vercel.app

![The front page: a headline being corrected by a red and blue pencil](docs/front-page.jpg)

## What it does

- **Write together.** Everyone's cursor and words appear as they type. Work done offline is merged when the connection returns.
- **Replay a page.** Drag through its history in each writer's colour, watch it play, and go back to any version.
- **Share with a link.** Let people edit or only read, change that per person, or turn the link off. Removing someone cuts them off at once.
- **Start without an account.** A guest can sign up later and keep the same pages.
- **Bring files in and out.** Opens `.txt` and `.md`, saves Markdown, and prints cleanly.
- **Undo deletions.** Deleted pages stay in the bin for 30 days.

![Two people writing on one page](docs/two-people.jpg)

## How it works

| Part | Built with |
| --- | --- |
| `client/` | React 19, Vite, Tiptap, Yjs, Framer Motion, plain CSS |
| `server/` | Node, Express, Hocuspocus (WebSockets), Node's built-in SQLite |

Each page is a [Yjs](https://yjs.dev) document, so two people can type in the same sentence without overwriting each other. The browser sends small changes over a WebSocket. The server saves the page, and keeps each change with its writer and time. The replay rebuilds the page from those changes.

The website sends `/api` requests to the server through Vercel, so the sign-in cookie belongs to the site itself. Vercel can't forward WebSockets, so the browser opens that connection straight to the server, using a ticket that works once and expires after 30 seconds.

## Security

- Passwords are hashed with scrypt. Sign-in tokens are stored only as hashes, in `HttpOnly`, `SameSite` cookies.
- The server checks what a person may do on every request and every live connection. It drops edits from people who can only read, and never sends them the history.
- Names and colours on cursors come from the server, so nobody can pretend to be someone else.
- Requests that change something must be JSON, are limited in size and are rate limited.
- A strict Content Security Policy allows no inline scripts or styles.

## Run it

You need Node 22.18 or newer. There is no database to install.

```bash
cd server && npm install && npm run dev
```

In a second terminal:

```bash
cd client && npm install && npm run dev
```

Open http://localhost:5173.

| Server setting | Default | Meaning |
| --- | --- | --- |
| `PORT` | `4000` | Port to listen on |
| `NODE_ENV` | | Set to `production` for secure cookies |
| `DATABASE_PATH` | `server/data/docly.db` | Where pages are saved |
| `RATE_LIMITS` | | `off` turns rate limits off, for tests only |

On Render, the server also reads the `RENDER` and `RENDER_EXTERNAL_URL` settings that Render adds. If the server moves, change its address in `client/vercel.json`.

## Test it

```bash
cd server && npm test
cd client && npm test
```

The server tests start a real server and connect several people to it. They cover sign-in, permissions, impersonation, live editing and imports.

## Known limits

- The demo server is on Render's free plan. It sleeps when unused, so the first visit can take up to a minute, and it forgets its pages when it restarts.
- There is no password reset, because the server doesn't send email.

The notes for the original July 2026 assignment are in [docs/assignment](docs/assignment).

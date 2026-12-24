import express from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { addGuest, checkPassword, cleanName, describe, endSession, findUser, mustBeSignedIn, register, signIn, signOut } from "./accounts.js";
import { run } from "./db.js";
import { addPage, invites, pages } from "./pages.js";
import { Problem } from "./problem.js";
import { blocksFrom, newDocument } from "./text.js";

const MINUTE = 60_000;

// The site reaches this server through Vercel, so the visitor is the first address in the list.
// A caller can make that address up, which is why sign-in is also limited by email.
const visitor = (req) => ipKeyGenerator((req.headers["x-forwarded-for"]?.split(",")[0] ?? req.socket.remoteAddress ?? "").trim());

const limit = (options) =>
  rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    keyGenerator: visitor,
    skip: () => process.env.RATE_LIMITS === "off",
    handler: (req, res) => res.status(429).json({ error: "That's a lot of tries. Wait a few minutes, then try again." }),
    ...options,
  });

const WELCOME = `# How this page works

Everything you type is saved as you go. There is no save button.

Press **Share** to make a link. Whoever opens it writes in their own colour, at the same time as you.

Press **Replay** to watch the page being written, with every deleted word still there.

- Select some words to make them bold or a heading
- Bring in a .txt or .md file from your desk
- Save a page as Markdown, or print it

Delete all of this when you're ready to write.`;

function start(res, user) {
  signIn(res, user);
  addPage(user, newDocument("Read me first", blocksFrom(WELCOME, true)));
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } }));
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  // Only JSON gets in. Another site can't send that here without the browser asking first, and we never say yes.
  app.use(express.json({ limit: "1mb" }));
  app.use((req, res, next) => {
    if (!["GET", "HEAD"].includes(req.method) && !req.is("application/json")) throw new Problem(415, "Send JSON.");
    next();
  });

  const health = (req, res) => res.json({ status: "ok" });
  app.get("/health", health);
  app.get("/api/health", health);

  const api = express.Router();
  api.use(limit({ windowMs: MINUTE, limit: 300 }));
  api.use(findUser);

  api.get("/me", (req, res) => {
    res.json({ user: req.user && describe(req.user), temporary: Boolean(process.env.RENDER) && !process.env.DATABASE_PATH });
  });
  api.patch("/me", mustBeSignedIn, (req, res) => {
    const name = cleanName(req.body?.name);
    run("UPDATE users SET name = ? WHERE id = ?", name, req.user.id);
    res.json({ user: describe({ ...req.user, name }) });
  });

  const newcomers = [limit({ windowMs: 60 * MINUTE, limit: 20 }), limit({ windowMs: 60 * MINUTE, limit: 500, keyGenerator: () => "everyone" })];
  api.post("/guests", newcomers, (req, res) => {
    if (req.user) return void res.json({ user: describe(req.user) });
    const user = addGuest(req.body?.name);
    start(res, user);
    res.status(201).json({ user: describe(user) });
  });
  api.post("/users", newcomers, async (req, res) => {
    if (req.user?.email) throw new Problem(409, "You already have an account.");
    const user = await register(req.user, req.body);
    if (!req.user) start(res, user);
    res.status(201).json({ user: describe(user) });
  });

  api.post(
    "/session",
    limit({ windowMs: 15 * MINUTE, limit: 30, skipSuccessfulRequests: true }),
    limit({ windowMs: 15 * MINUTE, limit: 10, skipSuccessfulRequests: true, keyGenerator: (req) => `email ${String(req.body?.email).trim().toLowerCase().slice(0, 200)}` }),
    async (req, res) => {
      const user = await checkPassword(req.body);
      endSession(req);
      signIn(res, user);
      res.json({ user: describe(user) });
    },
  );
  api.delete("/session", (req, res) => {
    signOut(req, res);
    res.json({ ok: true });
  });

  api.use("/invites", invites);
  api.use("/pages", mustBeSignedIn, pages);
  app.use("/api", api);

  app.use(() => {
    throw new Problem(404, "There's nothing here.");
  });
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof Problem) return res.status(error.status).json({ error: error.message });
    if (error.type === "entity.too.large") return res.status(413).json({ error: "That's too big. The most is 1 MB." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "That isn't valid JSON." });
    console.error(error);
    res.status(500).json({ error: "Something broke on our side. Try again in a minute." });
  });
  return app;
}

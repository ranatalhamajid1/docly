import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { one, run, together } from "./db.js";
import { Problem } from "./problem.js";

const DAY = 24 * 60 * 60 * 1000;
const SESSION_DAYS = 30;
const production = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
const COOKIE = production ? "__Host-docly" : "docly";

const derive = promisify(scrypt);
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
export const newId = (bytes = 12) => randomBytes(bytes).toString("base64url");

async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, 32, COST)).toString("hex")}`;
}

async function matches(password, stored) {
  const [salt, key] = stored.split(":");
  return timingSafeEqual(await derive(password, Buffer.from(salt, "hex"), 32, COST), Buffer.from(key, "hex"));
}
// Checked when the email is unknown, so both answers take the same time.
const nobody = hashPassword(newId());

export function cleanName(value) {
  const name = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!name || name.length > 40) throw new Problem(400, "Enter a name of up to 40 characters.");
  return name;
}

function cleanEmail(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Problem(400, "Enter an email address, like name@example.com.");
  return email;
}

function cleanPassword(value) {
  if (typeof value !== "string" || value.length < 10 || value.length > 200) throw new Problem(400, "Use a password of 10 characters or more.");
  return value;
}

export const describe = (user) => ({ id: user.id, name: user.name, email: user.email, guest: !user.email });

export function addGuest(name = "Guest") {
  const user = { id: newId(), name: cleanName(name), email: null };
  run("INSERT INTO users (id, name, created_at) VALUES (?, ?, ?)", user.id, user.name, Date.now());
  return user;
}

/** Makes an account. A guest keeps their pages, because the same person gets the email and password. */
export async function register(guest, body) {
  const name = cleanName(body?.name);
  const email = cleanEmail(body?.email);
  const password = await hashPassword(cleanPassword(body?.password));
  if (one("SELECT id FROM users WHERE email = ?", email)) throw new Problem(409, "That email already has an account. Sign in instead.");
  const id = guest?.id ?? newId();
  if (guest) run("UPDATE users SET name = ?, email = ?, password = ? WHERE id = ?", name, email, password, id);
  else run("INSERT INTO users (id, name, email, password, created_at) VALUES (?, ?, ?, ?, ?)", id, name, email, password, Date.now());
  return one("SELECT * FROM users WHERE id = ?", id);
}

export async function checkPassword(body) {
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password.slice(0, 200) : "";
  const user = one("SELECT * FROM users WHERE email = ?", email);
  const right = await matches(password, user?.password ?? (await nobody));
  if (!user || !right) throw new Problem(401, "That email and password don't match.");
  return user;
}

export function signIn(res, user) {
  const token = newId(32);
  run("INSERT INTO sessions (hash, user_id, expires_at) VALUES (?, ?, ?)", sha256(token), user.id, Date.now() + SESSION_DAYS * DAY);
  res.cookie(COOKIE, token, { httpOnly: true, secure: production, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * DAY });
}

const cookieIn = (req) => req.headers.cookie?.split("; ").find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

export function endSession(req) {
  const token = cookieIn(req);
  if (token) run("DELETE FROM sessions WHERE hash = ?", sha256(token));
}

export function signOut(req, res) {
  endSession(req);
  res.clearCookie(COOKIE, { httpOnly: true, secure: production, sameSite: "lax", path: "/" });
}

/** Puts the signed-in person on req.user, or null. */
export function findUser(req, res, next) {
  const token = cookieIn(req);
  req.user = (token && one("SELECT users.* FROM sessions JOIN users ON users.id = user_id WHERE hash = ? AND expires_at > ?", sha256(token), Date.now())) || null;
  next();
}

export function mustBeSignedIn(req, res, next) {
  if (!req.user) throw new Problem(401, "Sign in to carry on.");
  next();
}

/** Forgets old sessions, guests who can no longer come back, and pages 30 days in the bin. */
export function tidy(now = Date.now()) {
  together(() => {
    run("DELETE FROM sessions WHERE expires_at <= ?", now);
    run(`DELETE FROM pages WHERE id IN (SELECT page_id FROM members JOIN users ON users.id = user_id
         WHERE can = 'own' AND email IS NULL AND created_at < ? AND NOT EXISTS (SELECT 1 FROM sessions WHERE sessions.user_id = users.id))`, now - DAY);
    run("DELETE FROM users WHERE email IS NULL AND created_at < ? AND NOT EXISTS (SELECT 1 FROM sessions WHERE user_id = users.id)", now - DAY);
    run("DELETE FROM pages WHERE deleted_at < ?", now - 30 * DAY);
  });
}

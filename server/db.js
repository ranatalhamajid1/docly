import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const file = process.env.DATABASE_PATH || path.join(import.meta.dirname, "data", "docly.db");
fs.mkdirSync(path.dirname(file), { recursive: true });

export const db = new DatabaseSync(file);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,          -- empty for guests
    password TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    hash TEXT PRIMARY KEY,      -- of the cookie, so a copy of this table signs nobody in
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pages (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT '',
    excerpt TEXT NOT NULL DEFAULT '[]',
    state BLOB NOT NULL,        -- the Yjs document
    link_token TEXT UNIQUE,
    link_can TEXT,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS members (
    page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    can TEXT NOT NULL CHECK (can IN ('own', 'edit', 'view')),
    ink INTEGER NOT NULL,       -- which pencil colour this person writes in
    PRIMARY KEY (page_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS members_by_user ON members(user_id);

  CREATE TABLE IF NOT EXISTS edits (
    id INTEGER PRIMARY KEY,
    page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    change BLOB NOT NULL
  );
  CREATE INDEX IF NOT EXISTS edits_by_page ON edits(page_id, id);
`);

const prepared = new Map();

/** one("SELECT …", a, b), all(…) and run(…) keep each statement for reuse. */
function statement(sql) {
  if (!prepared.has(sql)) prepared.set(sql, db.prepare(sql));
  return prepared.get(sql);
}
export const one = (sql, ...values) => statement(sql).get(...values);
export const all = (sql, ...values) => statement(sql).all(...values);
export const run = (sql, ...values) => statement(sql).run(...values);

export function together(work) {
  db.exec("BEGIN");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

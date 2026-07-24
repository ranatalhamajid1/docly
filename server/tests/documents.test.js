import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Use a dedicated, disposable test database so these tests never touch
// the real development database.
const TEST_DB_PATH = path.join(__dirname, "test.db");
process.env.TEST_DB_PATH = TEST_DB_PATH;

if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
if (fs.existsSync(`${TEST_DB_PATH}-wal`)) fs.unlinkSync(`${TEST_DB_PATH}-wal`);
if (fs.existsSync(`${TEST_DB_PATH}-shm`)) fs.unlinkSync(`${TEST_DB_PATH}-shm`);

// Patch better-sqlite3's default path by pointing db.js at a temp copy of
// the schema against the test db file directly.
import Database from "better-sqlite3";

const schema = fs.readFileSync(path.join(__dirname, "..", "database", "schema.sql"), "utf-8");
const testDb = new Database(TEST_DB_PATH);
testDb.pragma("foreign_keys = ON");
testDb.exec(schema);

const passwordHash = bcrypt.hashSync("123456", 10);
testDb.prepare("INSERT INTO users (name, email, password) VALUES (?, ?, ?)").run(
  "Talha",
  "talha@test.com",
  passwordHash
);
testDb.prepare("INSERT INTO users (name, email, password) VALUES (?, ?, ?)").run(
  "Reviewer",
  "reviewer@test.com",
  passwordHash
);
testDb.close();

// Point better-sqlite3 imports used by the app at the same test db file by
// temporarily swapping app.db before importing the app.
const REAL_DB_PATH = path.join(__dirname, "..", "database", "app.db");
const BACKUP_DB_PATH = path.join(__dirname, "..", "database", "app.db.bak");

// IMPORTANT: the swap must happen BEFORE app.js (and therefore db.js) is
// imported, since db.js opens the database file at import time.
let restoredBackup = false;
if (fs.existsSync(REAL_DB_PATH)) {
  fs.copyFileSync(REAL_DB_PATH, BACKUP_DB_PATH);
  restoredBackup = true;
}
[`${REAL_DB_PATH}-wal`, `${REAL_DB_PATH}-shm`].forEach((f) => {
  if (fs.existsSync(f)) fs.unlinkSync(f);
});
fs.copyFileSync(TEST_DB_PATH, REAL_DB_PATH);

const { createApp } = await import("../app.js");
const app = createApp();

afterAll(() => {
  if (restoredBackup) {
    fs.copyFileSync(BACKUP_DB_PATH, REAL_DB_PATH);
    fs.unlinkSync(BACKUP_DB_PATH);
  } else if (fs.existsSync(REAL_DB_PATH)) {
    fs.unlinkSync(REAL_DB_PATH);
  }
  [TEST_DB_PATH, `${TEST_DB_PATH}-wal`, `${TEST_DB_PATH}-shm`, `${REAL_DB_PATH}-wal`, `${REAL_DB_PATH}-shm`].forEach((f) => {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  });
});

async function loginAs(email) {
  const res = await request(app).post("/login").send({ email, password: "123456" });
  return res.body.user;
}

describe("POST /documents", () => {
  it("creates a document for the authenticated user", async () => {
    const user = await loginAs("talha@test.com");

    const res = await request(app)
      .post("/documents")
      .set("x-user-id", user.id)
      .send({ title: "My First Document" });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe("My First Document");
    expect(res.body.ownerId).toBe(user.id);
    expect(res.body.contentJson).toBeDefined();
  });

  it("rejects requests without authentication", async () => {
    const res = await request(app).post("/documents").send({ title: "No Auth" });
    expect(res.status).toBe(401);
  });
});

describe("POST /documents/:id/share", () => {
  it("rejects sharing with an email that does not belong to any user", async () => {
    const owner = await loginAs("talha@test.com");

    const createRes = await request(app)
      .post("/documents")
      .set("x-user-id", owner.id)
      .send({ title: "Shareable Doc" });

    const docId = createRes.body.id;

    const shareRes = await request(app)
      .post(`/documents/${docId}/share`)
      .set("x-user-id", owner.id)
      .send({ email: "does-not-exist@test.com" });

    expect(shareRes.status).toBe(404);
    expect(shareRes.body.error).toMatch(/no user exists/i);
  });

  it("rejects sharing the same document with the same user twice", async () => {
    const owner = await loginAs("talha@test.com");

    const createRes = await request(app)
      .post("/documents")
      .set("x-user-id", owner.id)
      .send({ title: "Double Share Doc" });

    const docId = createRes.body.id;

    const first = await request(app)
      .post(`/documents/${docId}/share`)
      .set("x-user-id", owner.id)
      .send({ email: "reviewer@test.com" });

    expect(first.status).toBe(201);

    const second = await request(app)
      .post(`/documents/${docId}/share`)
      .set("x-user-id", owner.id)
      .send({ email: "reviewer@test.com" });

    expect(second.status).toBe(409);
  });
});

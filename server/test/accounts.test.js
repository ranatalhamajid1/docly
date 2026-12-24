import assert from "node:assert/strict";
import { after, test } from "node:test";
import { browser, guest, one, run, stop } from "./start.js";
import { tidy } from "../accounts.js";

after(stop);
const DAY = 24 * 60 * 60 * 1000;

test("a guest gets a cookie scripts can't read, and a first page", async () => {
  const call = browser();
  assert.equal((await call("GET", "/me")).body.user, null);
  const made = await call("POST", "/guests", {});
  assert.equal(made.status, 201);
  assert.match(made.set, /HttpOnly/);
  assert.match(made.set, /SameSite=Lax/);
  assert.equal((await call("GET", "/me")).body.user.guest, true);
  assert.equal((await call("GET", "/pages")).body.pages.length, 1);
  assert.equal(one("SELECT COUNT(*) AS n FROM sessions WHERE hash = ?", made.set.split(/[=;]/)[1]).n, 0, "the cookie itself is never stored");
});

test("a guest who makes an account keeps their pages", async () => {
  const call = await guest();
  const { id } = (await call("POST", "/pages", {})).body;
  const account = { name: "Sana", email: "Sana@Example.com", password: "a long password" };
  assert.equal((await call("POST", "/users", account)).body.user.email, "sana@example.com");
  assert.equal((await call("POST", "/users", account)).status, 409);

  const later = browser();
  assert.equal((await later("POST", "/session", { email: "sana@example.com", password: "wrong password" })).status, 401);
  assert.equal((await later("POST", "/session", { email: "nobody@example.com", password: "wrong password" })).body.error, "That email and password don't match.");
  assert.equal((await later("POST", "/session", account)).status, 200);
  assert.ok((await later("GET", "/pages")).body.pages.some((page) => page.id === id));
  assert.doesNotMatch(one("SELECT password FROM users WHERE email = 'sana@example.com'").password, /a long password/);

  await later("DELETE", "/session", {});
  assert.equal((await later("GET", "/pages")).status, 401);
  assert.equal((await call("GET", "/pages")).status, 200, "the other browser stays signed in");
});

test("bad details are turned down", async () => {
  const good = { name: "Omar", email: "omar@example.com", password: "a long password" };
  for (const bad of [{ name: "" }, { name: "x".repeat(41) }, { email: "omar" }, { password: "short" }, { password: 1234567890 }, { email: { $ne: 1 } }]) {
    assert.equal((await browser()("POST", "/users", { ...good, ...bad })).status, 400, JSON.stringify(bad));
  }
  for (const body of [{}, { email: ["a"], password: {} }]) assert.equal((await browser()("POST", "/session", body)).status, 401);
});

test("the old way in is gone", async () => {
  const id = one("SELECT id FROM users LIMIT 1").id;
  for (const who of [id, "1"]) assert.equal((await browser()("GET", "/pages", undefined, { "x-user-id": who })).status, 401);
});

test("forms on other sites can't send anything", async () => {
  const call = await guest();
  for (const type of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x"]) {
    assert.equal((await call("POST", "/pages", "{}", { "Content-Type": type })).status, 415, type);
  }
  const asked = await call("GET", "/pages", undefined, { origin: "https://elsewhere.example" });
  assert.equal(asked.headers.get("access-control-allow-origin"), null);
});

test("broken and huge requests get a clear answer", async () => {
  const call = await guest();
  assert.equal((await call("POST", "/pages", "{oops")).status, 400);
  assert.equal((await call("POST", "/pages", { name: "a.txt", text: "x".repeat(1100000) })).status, 413);
  assert.equal((await call("GET", "/nothing")).status, 404);
});

test("tidying keeps accounts and forgets guests who can't come back", async () => {
  const left = await guest("Left");
  const { id } = (await left("POST", "/pages", {})).body;
  const { id: leftId } = (await left("GET", "/me")).body.user;
  const stays = await guest("Stays");
  const { id: staysId } = (await stays("GET", "/me")).body.user;
  run("DELETE FROM sessions WHERE user_id = ?", leftId);
  tidy(Date.now() + 2 * DAY);
  assert.equal(one("SELECT 1 FROM users WHERE id = ?", leftId), undefined);
  assert.equal(one("SELECT 1 FROM pages WHERE id = ?", id), undefined);
  assert.ok(one("SELECT 1 FROM users WHERE id = ?", staysId));
  assert.ok(one("SELECT 1 FROM users WHERE email = 'sana@example.com'"));
});

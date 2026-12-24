import assert from "node:assert/strict";
import { after, test } from "node:test";
process.env.RATE_LIMITS = "on";
const { browser, stop } = await import("./start.js");
after(stop);

test("password guessing is stopped, even from many addresses", async () => {
  const call = browser();
  const tries = [];
  for (let i = 0; i < 12; i++) tries.push((await call("POST", "/session", { email: "sana@example.com", password: "guess" }, { "x-forwarded-for": `10.0.0.${i}` })).status);
  assert.deepEqual(tries.slice(0, 10), Array(10).fill(401));
  assert.deepEqual(tries.slice(10), [429, 429]);
  assert.equal((await call("POST", "/session", { email: "omar@example.com", password: "guess" }, { "x-forwarded-for": "10.0.0.1" })).status, 401, "other people can still sign in");
});

test("one visitor can't make endless guests", async () => {
  const statuses = [];
  for (let i = 0; i < 21; i++) statuses.push((await browser()("POST", "/guests", {}, { "x-forwarded-for": "10.1.1.1" })).status);
  assert.equal(statuses.filter((status) => status === 201).length, 20);
  assert.equal(statuses.at(-1), 429);
  assert.equal((await browser()("POST", "/guests", {}, { "x-forwarded-for": "10.1.1.2" })).status, 201);
});

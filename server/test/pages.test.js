import assert from "node:assert/strict";
import { after, test } from "node:test";
import * as Y from "yjs";
import { guest, join, one, stop, until } from "./start.js";

after(stop);
const make = async (call) => (await call("POST", "/pages", {})).body.id;
async function share(owner, id, can) {
  return (await owner("PUT", `/pages/${id}/link`, { can })).body.link?.token;
}

test("strangers can't see, open or change a page", async () => {
  const owner = await guest("Owner");
  const stranger = await guest("Stranger");
  const id = await make(owner);
  for (const [method, route, body] of [
    ["GET", ""], ["GET", "/history"], ["POST", "/ticket", {}], ["PATCH", "", { title: "Mine" }], ["DELETE", "", {}], ["PUT", "/link", { can: "edit" }],
  ]) assert.equal((await stranger(method, `/pages/${id}${route}`, body)).status, 404, `${method} ${route}`);
  assert.equal((await stranger("POST", "/pages", { copy: id })).status, 404);
  assert.ok(!(await stranger("GET", "/pages")).body.pages.some((page) => page.id === id));

  const other = await make(stranger);
  const { ticket } = (await stranger("POST", `/pages/${other}/ticket`, {})).body;
  for (const token of ["", "guess", ticket]) {
    const attempt = await join(stranger, id, token || "empty");
    assert.deepEqual(attempt.states, ["refused"]);
    assert.equal(attempt.read(), "");
    attempt.leave();
  }
});

test("two people write at once, and both end with the same page", async () => {
  const sana = await guest("Sana");
  const omar = await guest("Omar");
  const id = await make(sana);
  const token = await share(sana, id, "edit");
  assert.equal((await omar("GET", `/invites/${token}`)).body.owner, "Sana");
  assert.equal((await omar("POST", `/invites/${token}`, {})).body.id, id);

  const one1 = await join(sana, id);
  const two = await join(omar, id);
  one1.write("From Sana");
  two.write("From Omar");
  await until(() => one1.read() === two.read() && /Sana/.test(two.read()) && /Omar/.test(two.read()), "both to match");

  // Nobody can pretend to be someone else.
  two.provider.setAwarenessField("user", { name: "Sana", ink: 0, id: "x" });
  await until(() => [...one1.provider.awareness.getStates().values()].some((state) => state.user?.name === "Omar"), "Omar's name");
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal([...one1.provider.awareness.getStates()].find(([client]) => client === two.document.clientID)[1].user.ink, 1);
  one1.leave();
  two.leave();

  await until(() => one("SELECT excerpt FROM pages WHERE id = ?", id).excerpt.includes("From Omar"), "the page to be saved");
  const { edits } = (await omar("GET", `/pages/${id}/history`)).body;
  assert.equal(new Set(edits.map((edit) => edit.by)).size, 2);
  const replay = new Y.Doc();
  for (const edit of edits) Y.applyUpdate(replay, Buffer.from(edit.change, "base64"));
  assert.match(replay.getXmlFragment("default").toString(), /From Sana.*From Omar|From Omar.*From Sana/s);
});

test("a reader can read live but not write or see deleted words", async () => {
  const owner = await guest("Owner");
  const reader = await guest("Reader");
  const id = await make(owner);
  await reader("POST", `/invites/${await share(owner, id, "view")}`, {});
  assert.equal((await reader("GET", `/pages/${id}/history`)).status, 403);
  assert.equal((await reader("PATCH", `/pages/${id}`, { title: "Changed" })).status, 403);
  assert.equal((await reader("GET", `/pages/${id}`)).body.link, null);

  const writer = await join(owner, id);
  const watcher = await join(reader, id);
  writer.write("Published words");
  await until(() => /Published/.test(watcher.read()), "the reader to see it");
  watcher.write("Smuggled words");
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.doesNotMatch(writer.read(), /Smuggled/);
  writer.leave();
  watcher.leave();
});

test("removing someone cuts them off at once, and an old link stops working", async () => {
  const owner = await guest("Owner");
  const omar = await guest("Omar");
  const id = await make(owner);
  const token = await share(owner, id, "edit");
  await omar("POST", `/invites/${token}`, {});
  const omarId = (await omar("GET", "/me")).body.user.id;
  const open = await join(omar, id);
  await owner("PUT", `/pages/${id}/link`, { can: null });
  assert.equal((await owner("DELETE", `/pages/${id}/people/${omarId}`, {})).status, 200);
  await until(() => open.states.includes("refused"), "Omar to be cut off");
  assert.ok(open.states.includes("access changed"), "Omar's page is told straight away");
  assert.equal((await omar("GET", `/pages/${id}`)).status, 404);
  assert.equal((await omar("POST", `/invites/${token}`, {})).status, 404);
  open.leave();
});

test("the bin keeps a page until it's deleted for good", async () => {
  const owner = await guest("Owner");
  const omar = await guest("Omar");
  const id = await make(owner);
  await omar("POST", `/invites/${await share(owner, id, "edit")}`, {});
  assert.equal((await owner("DELETE", `/pages/${id}`, {})).status, 409);
  await owner("PATCH", `/pages/${id}`, { deleted: true });
  assert.equal((await omar("GET", `/pages/${id}`)).status, 404);
  assert.ok((await owner("GET", "/pages")).body.pages.find((page) => page.id === id).deletedAt);
  await owner("PATCH", `/pages/${id}`, { deleted: false });
  assert.equal((await omar("GET", `/pages/${id}`)).status, 200);
  await owner("PATCH", `/pages/${id}`, { deleted: true });
  assert.equal((await owner("DELETE", `/pages/${id}`, {})).status, 200);
  assert.equal(one("SELECT COUNT(*) AS n FROM edits WHERE page_id = ?", id).n, 0);
});

test("renaming reaches people who have the page open", async () => {
  const owner = await guest("Owner");
  const id = await make(owner);
  const open = await join(owner, id);
  await owner("PATCH", `/pages/${id}`, { title: "  Quarterly   plan " });
  await until(() => open.document.getMap("meta").get("title") === "Quarterly plan", "the new title");
  open.leave();
  await until(async () => (await owner("GET", "/pages")).body.pages.find((page) => page.id === id).title === "Quarterly plan", "the title to be saved");
});

test("files come in with their formatting", async () => {
  const owner = await guest("Owner");
  const text = "# Plan\n\nSome **bold** and *slanted* words, a [link](https://example.com) and [a trap](javascript:alert(1)).\nSecond line.\n\n- one\n- two\n\n1. first\n\n> quoted\n\n```\nlet a = 1;\n```\n---\nEnd <b>raw</b>";
  const { id } = (await owner("POST", "/pages", { name: "Plan.md", text })).body;
  const open = await join(owner, id);
  const html = open.read();
  assert.match(html, /<heading level="1">Plan<\/heading>/);
  assert.match(html, /<bold>bold<\/bold>/);
  assert.match(html, /<italic>slanted<\/italic>/);
  assert.match(html, /<link href="https:\/\/example.com">link<\/link>/);
  assert.doesNotMatch(html, /href="javascript/);
  assert.match(html, /<bulletlist><listitem><paragraph>one/i);
  assert.match(html, /<orderedlist>/i);
  assert.match(html, /<codeblock>let a = 1;<\/codeblock>/i);
  open.leave();
  assert.equal((await owner("GET", `/pages/${id}`)).body.title, "Plan");

  const copy = (await owner("POST", "/pages", { copy: id })).body.id;
  assert.equal((await owner("GET", `/pages/${copy}`)).body.title, "Copy of Plan");
  const plain = (await owner("POST", "/pages", { name: "notes.txt", text: "**not bold**" })).body.id;
  assert.match(one("SELECT excerpt FROM pages WHERE id = ?", plain).excerpt, /\*\*not bold\*\*/);
  for (const bad of [{ name: "a.exe", text: "x" }, { name: "a.md", text: 5 }, { name: "a.txt", text: "a\u0000b" }]) assert.equal((await owner("POST", "/pages", bad)).status, 400);
});

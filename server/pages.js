import { Router } from "express";
import * as Y from "yjs";
import { newId } from "./accounts.js";
import { all, one, run, together } from "./db.js";
import { access, logEdit, newTicket, reconnect, rename, writeEdits } from "./live.js";
import { Problem } from "./problem.js";
import { blocksFrom, excerptOf, newDocument, setTitle, titleOf } from "./text.js";

export const pages = Router();
const MAX_PAGES = 500;

/** Finds the page for this person. Strangers get the same answer as for a page that doesn't exist. */
function find(user, id, needs = "view") {
  const may = access(id, user.id);
  if (!may || (may.deleted_at && may.can !== "own")) throw new Problem(404, "There's no page here, or it isn't shared with you.");
  if (needs === "own" && may.can !== "own") throw new Problem(403, "Only the page's owner can do that.");
  if (needs === "edit" && may.can === "view") throw new Problem(403, "You can read this page but not change it.");
  return { id, can: may.can };
}
const open = (req, needs) => find(req.user, req.params.id, needs);

function cleanTitle(value) {
  const title = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (title.length > 200) throw new Problem(400, "Use a title of up to 200 characters.");
  return title;
}

export function addPage(user, doc) {
  const { count } = one("SELECT COUNT(*) AS count FROM members WHERE user_id = ? AND can = 'own'", user.id);
  if (count >= MAX_PAGES) throw new Problem(403, `You have ${MAX_PAGES} pages, which is the most one person can have. Delete some first.`);
  const id = newId();
  const state = Y.encodeStateAsUpdate(doc);
  together(() => {
    run("INSERT INTO pages (id, title, excerpt, state, updated_at) VALUES (?, ?, ?, ?, ?)", id, titleOf(doc), excerptOf(doc), state, Date.now());
    run("INSERT INTO members (page_id, user_id, can, ink) VALUES (?, ?, 'own', 0)", id, user.id);
    logEdit(id, user.id, state);
  });
  return id;
}

pages.get("/", (req, res) => {
  const rows = all(
    `SELECT pages.id, title, excerpt, updated_at AS updatedAt, deleted_at AS deletedAt, mine.can, users.name AS owner,
       (SELECT COUNT(*) FROM members WHERE page_id = pages.id) AS people
     FROM members AS mine JOIN pages ON pages.id = mine.page_id
     JOIN members AS theirs ON theirs.page_id = pages.id AND theirs.can = 'own' JOIN users ON users.id = theirs.user_id
     WHERE mine.user_id = ? AND (deleted_at IS NULL OR mine.can = 'own') ORDER BY updated_at DESC`,
    req.user.id,
  );
  res.json({ pages: rows.map((row) => ({ ...row, excerpt: JSON.parse(row.excerpt) })) });
});

pages.post("/", (req, res) => {
  const { name, text, copy } = req.body ?? {};
  let doc;
  if (copy !== undefined) {
    const { id } = find(req.user, String(copy));
    doc = new Y.Doc();
    Y.applyUpdate(doc, one("SELECT state FROM pages WHERE id = ?", id).state);
    setTitle(doc, `Copy of ${titleOf(doc) || "an untitled page"}`.slice(0, 200));
  } else if (text !== undefined) {
    if (typeof text !== "string" || typeof name !== "string" || !/\.(txt|md)$/i.test(name)) throw new Problem(400, "Choose a .txt or .md file.");
    if (text.includes("\u0000")) throw new Problem(400, "That file isn't plain text.");
    doc = newDocument(cleanTitle(name.replace(/\.\w+$/, "").slice(0, 200)), blocksFrom(text, /\.md$/i.test(name)));
  } else doc = newDocument("");
  res.status(201).json({ id: addPage(req.user, doc) });
});

pages.get("/:id", (req, res) => {
  const { id, can } = open(req);
  const page = one("SELECT title, link_token, link_can, deleted_at FROM pages WHERE id = ?", id);
  res.json({
    id,
    can,
    title: page.title,
    deleted: Boolean(page.deleted_at),
    people: all("SELECT users.id, name, can, ink FROM members JOIN users ON users.id = user_id WHERE page_id = ? ORDER BY ink", id),
    link: can === "own" && page.link_token ? { token: page.link_token, can: page.link_can } : null,
  });
});

pages.post("/:id/ticket", (req, res) => {
  const { id } = open(req);
  const site = process.env.RENDER_EXTERNAL_URL || `http://${req.headers.host}`;
  res.json({ ticket: newTicket(id, req.user.id), url: `${site.replace(/^http/, "ws")}/live` });
});

// Replays show deleted words, so people who can only read don't get them.
pages.get("/:id/history", (req, res) => {
  const { id } = open(req, "edit");
  writeEdits(id);
  const edits = all("SELECT user_id AS by, at, change FROM edits WHERE page_id = ? ORDER BY id", id);
  res.json({ edits: edits.map((edit) => ({ ...edit, change: Buffer.from(edit.change).toString("base64") })) });
});

pages.patch("/:id", async (req, res) => {
  const { id } = open(req, "own");
  const { title, deleted } = req.body ?? {};
  if (title !== undefined) await rename(id, { id: req.user.id, name: req.user.name, ink: 0 }, cleanTitle(title));
  if (deleted !== undefined) {
    run("UPDATE pages SET deleted_at = ? WHERE id = ?", deleted ? Date.now() : null, id);
    if (deleted) reconnect(id);
  }
  res.json({ ok: true });
});

pages.delete("/:id", (req, res) => {
  const { id } = open(req, "own");
  if (!one("SELECT deleted_at FROM pages WHERE id = ?", id).deleted_at) throw new Problem(409, "Move the page to the bin first.");
  run("DELETE FROM pages WHERE id = ?", id);
  res.json({ ok: true });
});

pages.put("/:id/link", (req, res) => {
  const { id } = open(req, "own");
  const can = req.body?.can;
  if (![null, "edit", "view"].includes(can)) throw new Problem(400, "A link can let people edit or read.");
  const token = can && (one("SELECT link_token FROM pages WHERE id = ?", id).link_token ?? newId(18));
  run("UPDATE pages SET link_token = ?, link_can = ? WHERE id = ?", token, can, id);
  res.json({ link: can && { token, can } });
});

function member(req) {
  const found = one("SELECT can FROM members WHERE page_id = ? AND user_id = ?", req.params.id, req.params.userId);
  if (!found || found.can === "own") throw new Problem(404, "That person isn't on this page.");
}

pages.patch("/:id/people/:userId", (req, res) => {
  const { id } = open(req, "own");
  member(req);
  if (!["edit", "view"].includes(req.body?.can)) throw new Problem(400, "People can edit or read.");
  run("UPDATE members SET can = ? WHERE page_id = ? AND user_id = ?", req.body.can, id, req.params.userId);
  reconnect(id, req.params.userId);
  res.json({ ok: true });
});

pages.delete("/:id/people/:userId", (req, res) => {
  const { id } = open(req, req.params.userId === req.user.id ? "view" : "own");
  member(req);
  run("DELETE FROM members WHERE page_id = ? AND user_id = ?", id, req.params.userId);
  reconnect(id, req.params.userId);
  res.json({ ok: true });
});

export const invites = Router();

function invited(token) {
  const page = one("SELECT pages.id, title, link_can AS can, users.name AS owner FROM pages JOIN members ON page_id = pages.id AND members.can = 'own' JOIN users ON users.id = user_id WHERE link_token = ? AND deleted_at IS NULL", token);
  if (!page) throw new Problem(404, "This link doesn't work any more. Ask for a new one.");
  return page;
}

invites.get("/:token", (req, res) => {
  const { title, owner, can } = invited(req.params.token);
  res.json({ title, owner, can });
});

invites.post("/:token", (req, res) => {
  if (!req.user) throw new Problem(401, "Sign in to carry on.");
  const { id, can } = invited(req.params.token);
  const already = access(id, req.user.id);
  if (!already) {
    if (one("SELECT COUNT(*) AS count FROM members WHERE page_id = ?", id).count >= 50) throw new Problem(403, "This page already has 50 people.");
    const { ink } = one("SELECT MAX(ink) + 1 AS ink FROM members WHERE page_id = ?", id);
    run("INSERT INTO members (page_id, user_id, can, ink) VALUES (?, ?, ?, ?)", id, req.user.id, can, ink);
  } else if (already.can === "view" && can === "edit") run("UPDATE members SET can = 'edit' WHERE page_id = ? AND user_id = ?", id, req.user.id);
  res.json({ id });
});

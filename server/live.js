import { Hocuspocus } from "@hocuspocus/server";
import { WebSocketServer } from "ws";
import * as Y from "yjs";
import { newId } from "./accounts.js";
import { one, run } from "./db.js";
import { excerptOf, setTitle, titleOf } from "./text.js";

const MAX_MESSAGE = 1024 * 1024;
const MAX_PAGE = 5 * 1024 * 1024;
const EDIT_WINDOW = 1500;

export const access = (pageId, userId) => one("SELECT can, ink, deleted_at FROM members JOIN pages ON pages.id = page_id WHERE page_id = ? AND user_id = ?", pageId, userId);

/* The browser can't send its cookie to the live address, which is another site.
   It asks for a ticket first, and each ticket opens one page once. */
const tickets = new Map();
export function newTicket(pageId, userId) {
  const now = Date.now();
  for (const [key, ticket] of tickets) if (ticket.expires < now) tickets.delete(key);
  const key = newId(24);
  tickets.set(key, { pageId, userId, expires: now + 30_000 });
  return key;
}

/* Every change is kept with its author, so the page can be replayed. Changes one
   person makes within a second and a half are stored as one. */
const waiting = new Map();
function remember(pageId, userId, change) {
  const key = `${pageId} ${userId}`;
  const entry = waiting.get(key);
  if (entry) return void entry.changes.push(change);
  waiting.set(key, { pageId, userId, changes: [change], timer: setTimeout(() => write(key), EDIT_WINDOW) });
}
function write(key) {
  const entry = waiting.get(key);
  if (!entry) return;
  waiting.delete(key);
  clearTimeout(entry.timer);
  if (one("SELECT 1 FROM pages WHERE id = ?", entry.pageId)) logEdit(entry.pageId, entry.userId, Y.mergeUpdates(entry.changes));
}
export const logEdit = (pageId, userId, change) => run("INSERT INTO edits (page_id, user_id, at, change) VALUES (?, ?, ?, ?)", pageId, userId, Date.now(), change);
export function writeEdits(pageId) {
  for (const [key, entry] of waiting) if (!pageId || entry.pageId === pageId) write(key);
}

const sizes = new Map();

export const live = new Hocuspocus({
  quiet: true,
  debounce: 800,
  maxDebounce: 4000,
  authenticationTimeout: 10_000,

  async onAuthenticate({ token, documentName, connectionConfig }) {
    const ticket = tickets.get(token);
    tickets.delete(token);
    if (!ticket || ticket.expires < Date.now() || ticket.pageId !== documentName) throw new Error("This ticket isn't valid.");
    const may = access(documentName, ticket.userId);
    if (!may || may.deleted_at) throw new Error("No access.");
    connectionConfig.readOnly = may.can === "view";
    const { name } = one("SELECT name FROM users WHERE id = ?", ticket.userId);
    return { user: { id: ticket.userId, name, ink: may.ink } };
  },

  async onLoadDocument({ document, documentName }) {
    const page = one("SELECT state FROM pages WHERE id = ?", documentName);
    if (!page) throw new Error("No such page.");
    Y.applyUpdate(document, page.state);
    sizes.set(documentName, page.state.length);
  },

  async beforeHandleMessage({ documentName }) {
    if (sizes.get(documentName) > MAX_PAGE) throw new Error("This page is full.");
  },

  // Names and colours come from the server, so nobody can appear as someone else.
  async beforeHandleAwareness({ states, context }) {
    if (context?.user) for (const state of states.values()) if (state) state.user = context.user;
  },

  async onChange({ documentName, context, update }) {
    if (context?.user) remember(documentName, context.user.id, update);
  },

  async onStoreDocument({ document, documentName }) {
    writeEdits(documentName);
    const state = Y.encodeStateAsUpdate(document);
    sizes.set(documentName, state.length);
    run("UPDATE pages SET state = ?, title = ?, excerpt = ?, updated_at = ? WHERE id = ?", state, titleOf(document), excerptOf(document), Date.now(), documentName);
  },

  async afterUnloadDocument({ documentName }) {
    sizes.delete(documentName);
  },
});

/** Drops the live connections to a page, for one person or for everyone.
    Their editor connects again by itself, and then gets whatever access it has now. */
export function reconnect(pageId, userId) {
  for (const connection of live.documents.get(pageId)?.getConnections() ?? []) {
    if (!userId || connection.context.user?.id === userId) {
      connection.readOnly = true;
      // Proxies can sit on a closing connection for 20 seconds, so say it in a message as well.
      connection.sendStateless("access changed");
      connection.webSocket.close(4205, "Access changed");
      setTimeout(() => connection.webSocket.terminate(), 500).unref();
    }
  }
}

export async function rename(pageId, user, title) {
  const connection = await live.openDirectConnection(pageId, { user });
  await connection.transact((document) => setTitle(document, title));
  await connection.disconnect();
}

/** Accepts live connections on /live of the given web server. */
export function listenLive(server) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE });
  server.on("upgrade", (req, socket, head) => {
    if (new URL(req.url, "http://localhost").pathname !== "/live") return void socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) => {
      const client = live.handleConnection(ws, new Request(`http://localhost${req.url}`));
      ws.on("message", (data) => client.handleMessage(new Uint8Array(data)));
      ws.on("close", (code, reason) => client.handleClose({ code, reason: reason.toString() }));
      ws.on("error", () => ws.terminate());
    });
  });
  return async () => {
    sockets.clients.forEach((ws) => ws.terminate());
    await live.destroy();
    writeEdits();
  };
}

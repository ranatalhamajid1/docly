import fs from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { WebSocket } from "ws";
import * as Y from "yjs";

// Each test file runs in its own process, with its own empty database.
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "docly-test-"));
process.env.DATABASE_PATH = path.join(folder, "docly.db");
process.env.RATE_LIMITS ??= "off";

const { createApp } = await import("../app.js");
const { listenLive } = await import("../live.js");
export const { db, one, all, run } = await import("../db.js");

const server = createServer(createApp());
const stopLive = listenLive(server);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
export const site = `http://127.0.0.1:${server.address().port}`;

export async function stop() {
  await stopLive();
  server.closeAllConnections();
  server.close();
  db.close();
  fs.rmSync(folder, { recursive: true, force: true });
}

/** A person with their own cookie. */
export function browser() {
  let cookie = "";
  return async function call(method, route, body, headers = {}) {
    const response = await fetch(`${site}/api${route}`, {
      method,
      headers: { "Content-Type": "application/json", cookie, ...headers },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    const set = response.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: response.status, set, headers: response.headers, body: await response.json().catch(() => null) };
  };
}

export async function guest(name) {
  const call = browser();
  await call("POST", "/guests", { name });
  return call;
}

export async function until(check, what, ms = 4000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Waited too long: ${what}`);
}

/** Opens a page live, the way the editor does. */
export async function join(call, id, token) {
  const document = new Y.Doc();
  const states = [];
  const provider = new HocuspocusProvider({
    url: `${site.replace("http", "ws")}/live`,
    WebSocketPolyfill: WebSocket,
    name: id,
    document,
    token: token ?? (async () => (await call("POST", `/pages/${id}/ticket`, {})).body.ticket ?? "none"),
    onAuthenticationFailed: () => states.push("refused"),
    onSynced: () => states.push("synced"),
    onStateless: ({ payload }) => states.push(payload),
  });
  await until(() => states.length, "the live connection");
  const text = document.getXmlFragment("default");
  return {
    document,
    provider,
    states,
    read: () => text.toString(),
    write: (words) => {
      const line = new Y.XmlElement("paragraph");
      line.insert(0, [new Y.XmlText(words)]);
      text.push([line]);
    },
    leave: () => provider.destroy(),
  };
}

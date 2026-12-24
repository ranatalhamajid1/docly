import * as Y from "yjs";

/** The names Tiptap's editor gives its content in the shared document. */
export const body = (doc) => doc.getXmlFragment("default");
export const titleOf = (doc) => String(doc.getMap("meta").get("title") ?? "").slice(0, 200);
export const setTitle = (doc, title) => doc.getMap("meta").set("title", title);

const INLINE = /\*\*(.+?)\*\*|__(.+?)__|\*(.+?)\*|_(.+?)_|~~(.+?)~~|`(.+?)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/;

/** Splits "some **bold** text" into pieces of { text, marks }. */
function inline(text, marks = {}) {
  const found = INLINE.exec(text);
  if (!found) return text ? [{ text, marks }] : [];
  const [whole, bold, bold2, italic, italic2, strike, code, label, href] = found;
  let inner;
  if (code) inner = [{ text: code, marks: { ...marks, code: {} } }];
  else if (label) inner = inline(label, { ...marks, link: { href } });
  else if (strike) inner = inline(strike, { ...marks, strike: {} });
  else if (bold ?? bold2) inner = inline(bold ?? bold2, { ...marks, bold: {} });
  else inner = inline(italic ?? italic2, { ...marks, italic: {} });
  return [...inline(text.slice(0, found.index), marks), ...inner, ...inline(text.slice(found.index + whole.length), marks)];
}

function element(name, children = [], attributes = {}) {
  const node = new Y.XmlElement(name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (children.length) node.insert(0, children);
  return node;
}

function words(text, plain = false) {
  const node = new Y.XmlText();
  let at = 0;
  for (const piece of plain ? [{ text, marks: {} }] : inline(text)) {
    node.insert(at, piece.text, piece.marks);
    at += piece.text.length;
  }
  return node;
}

const paragraph = (text, plain) => element("paragraph", text ? [words(text, plain)] : []);

/** Turns a .txt or .md file into the editor's blocks. Plain text keeps its symbols as they are. */
export function blocksFrom(source, markdown) {
  const lines = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  if (!markdown) return lines.join("\n").split(/\n{2,}/).flatMap((part) => part.split("\n")).filter((line) => line.trim()).map((line) => paragraph(line, true));
  const blocks = [];
  let list = null;
  let run = [];
  const flush = () => {
    if (run.length) blocks.push(paragraph(run.join(" ")));
    if (list) blocks.push(element(list.kind, list.items));
    run = [];
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("```")) {
      flush();
      const code = [];
      while (++i < lines.length && !lines[i].startsWith("```")) code.push(lines[i]);
      blocks.push(element("codeBlock", code.length ? [words(code.join("\n"), true)] : []));
      continue;
    }
    const heading = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    const item = /^\s*(?:([-*+])|\d+[.)])\s+(.+)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push(element("heading", [words(heading[2])], { level: Math.min(heading[1].length, 3) }));
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      blocks.push(element("horizontalRule"));
    } else if (item) {
      const kind = item[1] ? "bulletList" : "orderedList";
      if (list?.kind !== kind) flush();
      if (run.length) flush();
      list ??= { kind, items: [] };
      list.items.push(element("listItem", [paragraph(item[2])]));
    } else if (quote) {
      flush();
      blocks.push(element("blockquote", [paragraph(quote[1])]));
    } else if (!line.trim()) flush();
    else {
      if (list) flush();
      run.push(line.trim());
    }
  }
  flush();
  return blocks;
}

export function newDocument(title, blocks = []) {
  const doc = new Y.Doc();
  doc.transact(() => {
    setTitle(doc, title);
    body(doc).insert(0, blocks.length ? blocks : [element("paragraph")]);
  });
  return doc;
}

const textIn = (node) => (node instanceof Y.XmlText ? node.toDelta().map((part) => (typeof part.insert === "string" ? part.insert : "")).join("") : node.toArray().map(textIn).join(" "));

/** The first lines of a page, for its small copy on the desk. */
export function excerptOf(doc) {
  const lines = [];
  const visit = (node, kind) => {
    if (lines.length >= 9) return;
    if (/List$/.test(node.nodeName) || node.nodeName === "blockquote") {
      node.toArray().forEach((child) => visit(child, node.nodeName === "blockquote" ? "quote" : "item"));
      return;
    }
    const text = textIn(node).slice(0, 160).trim();
    if (text) lines.push({ kind: node.nodeName === "heading" ? "heading" : kind, text });
  };
  body(doc).toArray().forEach((node) => visit(node, "text"));
  return JSON.stringify(lines);
}

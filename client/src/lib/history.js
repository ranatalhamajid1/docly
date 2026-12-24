import * as Y from "yjs";

/** The colour class for a person's place on the page. The owner writes in blue, the next person in red. */
export const inkOf = (ink) => `ink-${ink % 6}`;

/**
 * Plays a page's edits back, in order, into a document that keeps deleted words.
 * Each edit is { by, at, change }, where change is a Yjs update.
 */
export class Replay {
  constructor(edits) {
    this.edits = edits;
    this.reset();
  }

  reset() {
    this.doc?.destroy();
    this.doc = new Y.Doc({ gc: false });
    this.writers = new Map();
    this.step = 0;
  }

  /** Shows the page as it was after this many edits. */
  goTo(step) {
    if (step < this.step) this.reset();
    while (this.step < step) {
      const { by, change } = this.edits[this.step++];
      for (const { id } of Y.decodeUpdate(change).structs) if (!this.writers.has(id.client)) this.writers.set(id.client, by);
      Y.applyUpdate(this.doc, change);
    }
    return this.blocks();
  }

  blocks() {
    const found = [];
    this.collect(this.doc.getXmlFragment("default"), "text", found);
    // Turning a line into a heading replaces it. That isn't a deletion anyone would recognise, so hide it.
    return found.filter((block, i) => {
      if (!block.deleted) return true;
      const words = plain(block, false);
      return words.trim() && ![found[i - 1], found[i + 1]].some((next) => next && !next.deleted && plain(next, true).startsWith(words));
    });
  }

  collect(parent, kind, found) {
    for (let item = parent._start; item; item = item.right) {
      const node = item.content.type;
      if (!(node instanceof Y.XmlElement)) continue;
      const name = node.nodeName;
      if (name.endsWith("List") || name === "listItem" || name === "blockquote") {
        this.collect(node, name === "blockquote" ? "quote" : name === "listItem" ? kind : name === "orderedList" ? "number" : "bullet", found);
        continue;
      }
      const attribute = node._map.get("level")?.content.arr?.[0];
      found.push({
        key: `${item.id.client}-${item.id.clock}`,
        kind: name === "heading" ? `heading${attribute ?? 1}` : name === "codeBlock" ? "code" : name === "horizontalRule" ? "rule" : kind,
        deleted: item.deleted,
        runs: this.runs(node),
      });
    }
  }

  runs(node) {
    const runs = [];
    for (let child = node._start; child; child = child.right) {
      if (!(child.content.type instanceof Y.XmlText)) continue;
      const marks = {};
      for (let item = child.content.type._start; item; item = item.right) {
        const { content } = item;
        if (content instanceof Y.ContentFormat) {
          if (!item.deleted) marks[content.key] = content.value !== null;
        } else if (content instanceof Y.ContentString) {
          const run = { text: content.str, by: this.writers.get(item.id.client), deleted: item.deleted, bold: marks.bold, italic: marks.italic };
          const last = runs.at(-1);
          if (last && ["by", "deleted", "bold", "italic"].every((key) => last[key] === run[key])) last.text += run.text;
          else runs.push(run);
        }
      }
    }
    return runs;
  }
}

const plain = (block, live) => block.runs.filter((run) => !live || !run.deleted).map((run) => run.text).join("");

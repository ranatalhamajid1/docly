import * as Y from "yjs";

/** Two people writing a notice together, as real edits, for the replay on the front page. */
export const demoPeople = [
  { id: "blue", ink: 0 },
  { id: "red", ink: 1 },
];

export function demoEdits() {
  const docs = { blue: new Y.Doc(), red: new Y.Doc() };
  const edits = [];
  const by = (who, change) => {
    const doc = docs[who];
    const before = Y.encodeStateVector(doc);
    doc.transact(() => change(doc.getXmlFragment("default")));
    const update = Y.encodeStateAsUpdate(doc, before);
    for (const other of Object.values(docs)) if (other !== doc) Y.applyUpdate(other, update);
    edits.push({ by: who, at: edits.length, change: update });
  };
  const text = (body, line) => body.get(line).get(0);
  const add = (who, name, words, level) => {
    by(who, (body) => {
      const line = new Y.XmlElement(name);
      if (level) line.setAttribute("level", level);
      line.insert(0, [new Y.XmlText()]);
      body.push([line]);
    });
    type(who, edits.length && docs[who].getXmlFragment("default").length - 1, 0, words);
  };
  const type = (who, line, at, words) => {
    for (let i = 0; i < words.length; i += 3) by(who, (body) => text(body, line).insert(at + i, words.slice(i, i + 3)));
  };
  const find = (line, words) => docs.blue.getXmlFragment("default").get(line).get(0).toString().indexOf(words);
  const strike = (who, line, words) => {
    const at = find(line, words);
    for (let left = words.length; left > 0; left -= 3) by(who, (body) => text(body, line).delete(at + Math.max(0, left - 3), Math.min(3, left)));
    return at;
  };

  add("blue", "heading", "Street lunch", 1);
  add("blue", "paragraph", "We are pleased to announce that a lunch will take place on Sunday.");
  add("red", "paragraph", "Bring a chair.");
  type("red", 1, strike("red", 1, "We are pleased to announce that a lunch will take place on"), "Come and eat with us in Mill Lane this");
  type("blue", 2, find(2, "."), " and one dish to share");
  type("red", 1, find(1, "."), " at one");
  type("blue", 0, strike("blue", 0, "Street"), "The long");
  add("blue", "paragraph", "If it rains we move into the hall.");
  type("red", 3, strike("red", 3, "we move into"), "meet us in");
  return edits;
}

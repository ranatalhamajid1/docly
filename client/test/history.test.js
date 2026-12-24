import assert from "node:assert/strict";
import { test } from "node:test";
import { demoEdits } from "../src/lib/demo.js";
import { Replay } from "../src/lib/history.js";

const text = (blocks, live) => blocks.map((block) => block.runs.filter((run) => !live || !run.deleted).map((run) => run.text).join(""));

test("the end of a replay has everyone's words, and the deleted ones", () => {
  const edits = demoEdits();
  const blocks = new Replay(edits).goTo(edits.length);
  assert.deepEqual(text(blocks, true), ["The long lunch", "Come and eat with us in Mill Lane this Sunday at one.", "Bring a chair and one dish to share.", "If it rains meet us in the hall."]);
  assert.equal(blocks[0].kind, "heading1");
  assert.deepEqual(blocks[0].runs[0], { text: "Street", by: "blue", deleted: true, bold: undefined, italic: undefined });
  assert.ok(blocks[1].runs.some((run) => run.by === "red" && !run.deleted));
  assert.ok(blocks[1].runs.some((run) => run.by === "blue" && run.deleted));
});

test("going back shows the page as it was", () => {
  const edits = demoEdits();
  const replay = new Replay(edits);
  const early = text(replay.goTo(8), false);
  replay.goTo(edits.length);
  assert.deepEqual(text(replay.goTo(8), false), early);
  assert.equal(replay.goTo(8).length < replay.goTo(edits.length).length, true);
});

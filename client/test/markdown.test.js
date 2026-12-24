import assert from "node:assert/strict";
import { test } from "node:test";
import { toMarkdown } from "../src/lib/markdown.js";

const text = (words, ...marks) => ({ type: "text", text: words, marks: marks.map((mark) => (typeof mark === "string" ? { type: mark } : mark)) });
const line = (...content) => ({ type: "paragraph", content });

test("saves formatting as Markdown", () => {
  const list = (type, ...items) => ({ type, content: items.map((item) => ({ type: "listItem", content: [line(text(item))] })) });
  assert.equal(
    toMarkdown({
      content: [
        { type: "heading", attrs: { level: 2 }, content: [text("Plan")] },
        line(text("Some "), text("bold ", "bold"), text("words", "italic", { type: "link", attrs: { href: "https://example.com" } })),
        list("bulletList", "one", "two"),
        list("orderedList", "first", "second"),
        { type: "blockquote", content: [line(text("quoted"))] },
        { type: "codeBlock", content: [text("a * b")] },
      ],
    }),
    "## Plan\n\nSome **bold** [*words*](https://example.com)\n\n- one\n- two\n\n1. first\n2. second\n\n> quoted\n\n```\na * b\n```\n",
  );
});

test("symbols people typed stay symbols", () => {
  assert.equal(toMarkdown({ content: [line(text("# not a heading, 2*3*4")), line(text("- not a list"))] }), "\\# not a heading, 2\\*3\\*4\n\n\\- not a list\n");
});

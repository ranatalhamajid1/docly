/**
 * Converts plain text or lightweight markdown (.txt / .md) into a TipTap
 * compatible JSON document. This is intentionally simple: it recognizes
 * headings (#, ##, ###), bullet list items (-, *), numbered list items
 * (1., 2., ...) and falls back to plain paragraphs for everything else.
 * It is not a full markdown parser - just enough to make imported files
 * look reasonable inside the editor.
 */
export function textToTiptap(rawText) {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const content = [];

  let currentList = null; // { type: 'bulletList' | 'orderedList', items: [] }

  const flushList = () => {
    if (currentList) {
      content.push({
        type: currentList.type,
        content: currentList.items,
      });
      currentList = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed === "") {
      flushList();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushList();
      content.push({
        type: "heading",
        attrs: { level: headingMatch[1].length },
        content: [{ type: "text", text: headingMatch[2] }],
      });
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      if (!currentList || currentList.type !== "bulletList") {
        flushList();
        currentList = { type: "bulletList", items: [] };
      }
      currentList.items.push({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text: bulletMatch[1] }] }],
      });
      continue;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      if (!currentList || currentList.type !== "orderedList") {
        flushList();
        currentList = { type: "orderedList", items: [] };
      }
      currentList.items.push({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text: orderedMatch[1] }] }],
      });
      continue;
    }

    flushList();
    content.push({
      type: "paragraph",
      content: [{ type: "text", text: trimmed }],
    });
  }

  flushList();

  if (content.length === 0) {
    content.push({ type: "paragraph" });
  }

  return { type: "doc", content };
}

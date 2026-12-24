const escape = (text) => text.replace(/([\\`*_~[\]])/g, "\\$1");

function words(node) {
  return (node.content ?? [])
    .map((child) => {
      if (child.type === "hardBreak") return "  \n";
      const has = (name) => child.marks?.find((mark) => mark.type === name);
      if (has("code")) return `\`${child.text}\``;
      // Markdown needs its symbols against the word, with spaces outside them.
      const [, before, text, after] = /^(\s*)(.*?)(\s*)$/s.exec(child.text ?? "");
      if (!text) return before + after;
      let out = escape(text);
      if (has("strike")) out = `~~${out}~~`;
      if (has("italic")) out = `*${out}*`;
      if (has("bold")) out = `**${out}**`;
      if (has("link")) out = `[${out}](${has("link").attrs.href})`;
      return before + out + after;
    })
    .join("");
}

function block(node) {
  const children = node.content ?? [];
  switch (node.type) {
    case "heading":
      return `${"#".repeat(node.attrs.level)} ${words(node)}`;
    case "codeBlock":
      return `\`\`\`\n${children.map((child) => child.text).join("")}\n\`\`\``;
    case "blockquote":
      return children.map(block).join("\n\n").replace(/^/gm, "> ");
    case "bulletList":
    case "orderedList":
      return children
        .map((item, i) => {
          const mark = node.type === "bulletList" ? "- " : `${i + (node.attrs?.start ?? 1)}. `;
          return mark + (item.content ?? []).map(block).join("\n").replace(/\n/g, `\n${" ".repeat(mark.length)}`);
        })
        .join("\n");
    case "horizontalRule":
      return "---";
    default:
      return words(node).replace(/^(#{1,6}\s|[-+>]\s|\d+[.)]\s)/, "\\$1");
  }
}

/** Writes the editor's content as Markdown. */
export const toMarkdown = (content) => `${(content.content ?? []).map(block).filter(Boolean).join("\n\n")}\n`;

export function save(name, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  link.download = `${name.replace(/[\\/:*?"<>|]/g, "").trim() || "Untitled page"}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

import { useEditorState } from "@tiptap/react";
import { useState } from "react";
import { Dialog } from "./Dialog";

const ICONS = {
  Undo: "M7 4 3 8l4 4M3 8h9a4.5 4.5 0 0 1 0 9H8",
  Redo: "m13 4 4 4-4 4M17 8H8a4.5 4.5 0 0 0 0 9h4",
  "Bulleted list": "M8 5h9M8 10h9M8 15h9M3.5 5h.01M3.5 10h.01M3.5 15h.01",
  "Numbered list": "M9 5h8M9 10h8M9 15h8M3 3.5l1.2-.7V7M2.8 12.6c0-1.6 2.3-1.6 2.3-.2 0 1-2.3 2.2-2.3 3.6h2.5",
  Quote: "M4 4v12M8 6h9M8 10h9M8 14h5",
  Link: "M8.5 11.5a3.2 3.2 0 0 0 4.6 0l2.7-2.7a3.2 3.2 0 0 0-4.6-4.6L10 5.4M11.500 8.500a3.200 3.200 0 0 0-4.600 0L4.200 11.200a3.200 3.200 0 0 0 4.600 4.600L10 14.600",
};

function Tool({ name, on, disabled, run, children }) {
  return (
    <button type="button" aria-label={name} title={name} aria-pressed={on} disabled={disabled} onPointerDown={(event) => event.preventDefault()} onClick={run}>
      {children ?? (
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d={ICONS[name]} />
        </svg>
      )}
    </button>
  );
}

export function Tools({ editor }) {
  const [linking, setLinking] = useState(null);
  const now = useEditorState({
    editor,
    selector: ({ editor }) => ({
      style: [1, 2, 3].find((level) => editor.isActive("heading", { level })) ?? (editor.isActive("codeBlock") ? "code" : 0),
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      bullets: editor.isActive("bulletList"),
      numbers: editor.isActive("orderedList"),
      quote: editor.isActive("blockquote"),
      link: editor.isActive("link"),
      undo: editor.can().undo(),
      redo: editor.can().redo(),
    }),
  });
  const then = () => editor.chain().focus();

  function link(event) {
    event.preventDefault();
    const typed = new FormData(event.target).get("href").trim();
    const href = !typed || /^(https?:|mailto:)/i.test(typed) ? typed : `https://${typed}`;
    const range = then().extendMarkRange("link");
    if (!href) range.unsetLink().run();
    else if (editor.state.selection.empty && !now.link) then().insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href } }] }).run();
    else range.setLink({ href }).run();
    setLinking(null);
  }

  return (
    <>
      <div className="tools" role="toolbar" aria-label="Formatting">
        <select
          aria-label="Text style"
          value={now.style}
          onChange={({ target: { value } }) => (value === "code" ? then().setCodeBlock() : value === "0" ? then().setParagraph() : then().setHeading({ level: Number(value) })).run()}
        >
          <option value="0">Text</option>
          <option value="1">Large heading</option>
          <option value="2">Heading</option>
          <option value="3">Small heading</option>
          <option value="code">Code</option>
        </select>
        <Tool name="Bold" on={now.bold} run={() => then().toggleBold().run()}><b>B</b></Tool>
        <Tool name="Italic" on={now.italic} run={() => then().toggleItalic().run()}><i>I</i></Tool>
        <Tool name="Underline" on={now.underline} run={() => then().toggleUnderline().run()}><u>U</u></Tool>
        <Tool name="Strikethrough" on={now.strike} run={() => then().toggleStrike().run()}><s>S</s></Tool>
        <Tool name="Link" on={now.link} run={() => setLinking(editor.getAttributes("link").href ?? "")} />
        <Tool name="Bulleted list" on={now.bullets} run={() => then().toggleBulletList().run()} />
        <Tool name="Numbered list" on={now.numbers} run={() => then().toggleOrderedList().run()} />
        <Tool name="Quote" on={now.quote} run={() => then().toggleBlockquote().run()} />
        <Tool name="Undo" disabled={!now.undo} run={() => then().undo().run()} />
        <Tool name="Redo" disabled={!now.redo} run={() => then().redo().run()} />
      </div>
      {linking !== null && (
        <Dialog title="Link" onClose={() => setLinking(null)}>
          <form onSubmit={link}>
            <label className="field">
              Web address
              <input name="href" defaultValue={linking} placeholder="example.com" autoFocus maxLength={2000} />
              {linking && <small>Leave it empty to remove the link.</small>}
            </label>
            <button className="main">{linking ? "Change the link" : "Add the link"}</button>
          </form>
        </Dialog>
      )}
    </>
  );
}

function ToolbarButton({ onClick, active, disabled, title, children }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-sm font-medium transition ${
        active
          ? "bg-accent-soft text-accent"
          : "text-ink-soft hover:bg-surface-muted hover:text-ink"
      } ${disabled ? "cursor-not-allowed opacity-40 hover:bg-transparent" : ""}`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="mx-1 h-5 w-px bg-border" />;
}

export default function Toolbar({ editor, readOnly }) {
  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-surface p-1.5 shadow-sm">
      <ToolbarButton
        title="Undo (Ctrl+Z)"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={readOnly || !editor.can().undo()}
      >
        <UndoIcon />
      </ToolbarButton>
      <ToolbarButton
        title="Redo (Ctrl+Shift+Z)"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={readOnly || !editor.can().redo()}
      >
        <RedoIcon />
      </ToolbarButton>

      <Divider />

      <select
        title="Text style"
        disabled={readOnly}
        className="h-8 rounded-md border-0 bg-transparent px-1.5 text-sm font-medium text-ink-soft outline-none hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
        value={
          editor.isActive("heading", { level: 1 })
            ? "h1"
            : editor.isActive("heading", { level: 2 })
              ? "h2"
              : editor.isActive("heading", { level: 3 })
                ? "h3"
                : "p"
        }
        onChange={(e) => {
          const value = e.target.value;
          if (value === "p") {
            editor.chain().focus().setParagraph().run();
          } else {
            editor
              .chain()
              .focus()
              .toggleHeading({ level: Number(value.replace("h", "")) })
              .run();
          }
        }}
      >
        <option value="p">Normal text</option>
        <option value="h1">Heading 1</option>
        <option value="h2">Heading 2</option>
        <option value="h3">Heading 3</option>
      </select>

      <Divider />

      <ToolbarButton
        title="Bold (Ctrl+B)"
        active={editor.isActive("bold")}
        disabled={readOnly}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <strong>B</strong>
      </ToolbarButton>
      <ToolbarButton
        title="Italic (Ctrl+I)"
        active={editor.isActive("italic")}
        disabled={readOnly}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <em>I</em>
      </ToolbarButton>
      <ToolbarButton
        title="Underline (Ctrl+U)"
        active={editor.isActive("underline")}
        disabled={readOnly}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <span className="underline">U</span>
      </ToolbarButton>

      <Divider />

      <ToolbarButton
        title="Bullet list"
        active={editor.isActive("bulletList")}
        disabled={readOnly}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <BulletListIcon />
      </ToolbarButton>
      <ToolbarButton
        title="Numbered list"
        active={editor.isActive("orderedList")}
        disabled={readOnly}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <NumberListIcon />
      </ToolbarButton>
    </div>
  );
}

function UndoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M5 8H12a4 4 0 1 1 0 8H8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 5 5 8l3 3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function RedoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M15 8H8a4 4 0 1 0 0 8h4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 5l3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function BulletListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="14" r="1" fill="currentColor" stroke="none" />
      <path d="M8 6h8M8 10h8M8 14h8" strokeLinecap="round" />
    </svg>
  );
}
function NumberListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4">
      <text x="2.5" y="7.5" fontSize="5" fill="currentColor" stroke="none">1.</text>
      <text x="2.5" y="11.5" fontSize="5" fill="currentColor" stroke="none">2.</text>
      <text x="2.5" y="15.5" fontSize="5" fill="currentColor" stroke="none">3.</text>
      <path d="M8 6h8M8 10h8M8 14h8" strokeLinecap="round" />
    </svg>
  );
}

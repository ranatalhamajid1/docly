import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import toast from "react-hot-toast";
import Header from "../components/Header";
import Toolbar from "../components/Toolbar";
import Spinner from "../components/Spinner";
import { fetchDocument, saveDocument } from "../services/documentService";
import { useAutosave } from "../hooks/useAutosave";
import { formatRelativeTime } from "../utils/formatDate";

export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState(null);
  const [title, setTitle] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);

  const titleRef = useRef(title);
  titleRef.current = title;

  const readOnly = doc ? !doc.isOwner && doc.permission !== "edit" : false;

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({ placeholder: "Start writing..." }),
    ],
    editable: !readOnly,
    content: "",
    onUpdate: () => {
      autosave.scheduleSave();
    },
  });

  const performSave = useCallback(async () => {
    if (!editor || readOnly) return;
    const result = await saveDocument(id, {
      title: titleRef.current,
      contentJson: editor.getJSON(),
    });
    setLastSavedAt(result.updatedAt);
  }, [editor, id, readOnly]);

  const autosave = useAutosave(performSave, { intervalMs: 5000 });

  // Load document
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    fetchDocument(id)
      .then((data) => {
        if (cancelled) return;
        setDoc(data);
        setTitle(data.title);
        setLastSavedAt(data.updatedAt);
      })
      .catch((err) => {
        if (cancelled) return;
        setNotFound(true);
        toast.error(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Populate editor content once both doc and editor are ready
  useEffect(() => {
    if (editor && doc) {
      editor.commands.setContent(doc.contentJson || { type: "doc", content: [{ type: "paragraph" }] });
      editor.setEditable(!(doc ? !doc.isOwner && doc.permission !== "edit" : false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, doc]);

  // Ctrl+S / Cmd+S manual save
  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleManualSave();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, readOnly]);

  function handleTitleChange(e) {
    setTitle(e.target.value);
    autosave.scheduleSave();
  }

  async function handleManualSave() {
    try {
      await autosave.saveNow();
      toast.success("Document saved");
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas">
        <Spinner label="Loading document..." />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-canvas text-center">
        <p className="font-display text-lg font-semibold text-ink">Document not found</p>
        <p className="max-w-sm text-sm text-ink-soft">
          It may have been deleted, or you may not have access to it.
        </p>
        <button className="btn btn-primary" onClick={() => navigate("/")}>
          Back to dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <Header
        right={
          <div className="flex items-center gap-3">
            <AutosaveIndicator status={autosave.status} lastSavedAt={lastSavedAt} />
            {!readOnly && (
              <button className="btn btn-primary" onClick={handleManualSave}>
                Save
              </button>
            )}
          </div>
        }
      />

      <div className="border-b border-border bg-surface">
        <div className="mx-auto max-w-4xl px-5 py-3">
          <button
            onClick={() => navigate("/")}
            className="mb-2 flex items-center gap-1 text-xs font-medium text-ink-faint hover:text-ink"
          >
            <BackIcon /> All documents
          </button>
          <input
            className="w-full border-none bg-transparent font-display text-2xl font-bold text-ink outline-none placeholder:text-ink-faint"
            value={title}
            onChange={handleTitleChange}
            placeholder="Untitled Document"
            disabled={readOnly}
          />
          {readOnly && (
            <span className="mt-1 inline-flex items-center rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
              View only
            </span>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-4xl px-5 py-6">
        <div className="sticky top-[57px] z-10 mb-4">
          <Toolbar editor={editor} readOnly={readOnly} />
        </div>
        <div className="card min-h-[60vh] px-8 py-6 sm:px-12">
          <EditorContent editor={editor} />
        </div>
      </main>
    </div>
  );
}

function AutosaveIndicator({ status, lastSavedAt }) {
  const label =
    status === "saving"
      ? "Saving..."
      : status === "pending"
        ? "Unsaved changes"
        : status === "error"
          ? "Failed to save"
          : lastSavedAt
            ? `Saved ${formatRelativeTime(lastSavedAt)}`
            : "All changes saved";

  const dotClass =
    status === "saving"
      ? "bg-warning animate-pulse"
      : status === "pending"
        ? "bg-warning"
        : status === "error"
          ? "bg-danger"
          : "bg-success";

  return (
    <div className="hidden items-center gap-1.5 text-xs font-medium text-ink-faint sm:flex">
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {label}
    </div>
  );
}

function BackIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M10 3 5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

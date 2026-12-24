import { HocuspocusProvider } from "@hocuspocus/provider";
import { yXmlFragmentToProsemirrorJSON } from "@tiptap/y-tiptap";
import { Extension } from "@tiptap/core";
import { Collaboration } from "@tiptap/extension-collaboration";
import { CollaborationCaret } from "@tiptap/extension-collaboration-caret";
import { Placeholder } from "@tiptap/extensions";
import { Plugin } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import * as Y from "yjs";
import { api } from "../lib/api";
import { inkOf } from "../lib/history";
import { save, toMarkdown } from "../lib/markdown";
import { useSession } from "../lib/session";
import { Menu } from "../parts/Menu";
import { Logo } from "../parts/Pencil";
import { ReplayView } from "../parts/ReplayView";
import { Share } from "../parts/Share";
import { Tools } from "../parts/Tools";

/** The live connection to one page: its document, whether it's saved, and who else is here. */
function useLive(id, onChange) {
  const [live, setLive] = useState(null);
  const [synced, setSynced] = useState(false);
  const [online, setOnline] = useState(true);
  const [unsaved, setUnsaved] = useState(0);
  const [here, setHere] = useState([]);
  const changed = useRef(onChange);
  changed.current = onChange;

  useEffect(() => {
    let provider;
    let gone = false;
    const document = new Y.Doc();
    const askForTicket = () => api("POST", `/pages/${id}/ticket`);
    askForTicket()
      .then(({ url, ticket }) => {
        if (gone) return;
        let first = ticket;
        provider = new HocuspocusProvider({
          url,
          name: id,
          document,
          // Each ticket works once, so every new connection asks for another.
          token: async () => {
            const next = first ?? (await askForTicket()).ticket;
            first = null;
            return next;
          },
          onSynced: () => {
            setSynced(true);
            // The server also reconnects people when what they may do has changed.
            changed.current();
          },
          onStateless: () => changed.current(),
          onStatus: ({ status }) => setOnline(status !== "disconnected"),
          onUnsyncedChanges: ({ number }) => setUnsaved(number),
          onAuthenticationFailed: () => changed.current(),
          onAwarenessChange: ({ states }) => {
            const people = new Map(states.filter((state) => state.user).map((state) => [state.user.id, state.user]));
            setHere([...people.values()]);
          },
        });
        // The server fills in the real name and colour.
        provider.setAwarenessField("user", { id: "me" });
        setLive({ document, provider });
      })
      .catch(() => changed.current());
    return () => {
      gone = true;
      provider?.destroy();
      document.destroy();
      setLive(null);
      setSynced(false);
    };
  }, [id]);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  return { live, synced, online, unsaved, here };
}

function caret(user) {
  const element = document.createElement("span");
  element.className = `caret ${inkOf(user.ink ?? 5)}`;
  const label = document.createElement("span");
  label.textContent = user.name ?? "";
  element.append(label);
  return element;
}

function useTitle(document) {
  const [title, setTitle] = useState("");
  useEffect(() => {
    const meta = document.getMap("meta");
    const read = () => setTitle(meta.get("title") ?? "");
    read();
    meta.observe(read);
    return () => meta.unobserve(read);
  }, [document]);
  return title;
}

/** The title on the printed page, and for screen readers. */
const Heading = ({ document }) => <h1 className="print-title">{useTitle(document) || "Untitled page"}</h1>;

function Title({ document, canEdit }) {
  const title = useTitle(document);
  useEffect(() => {
    window.document.title = `${title || "Untitled page"} - Docly`;
    return () => void (window.document.title = "Docly: write on the same page");
  }, [title]);
  return <input className="title" value={title} readOnly={!canEdit} maxLength={200} placeholder="Untitled page" aria-label="Page title" onChange={(event) => document.getMap("meta").set("title", event.target.value)} />;
}

/**
 * Other people's words and cursors redraw the page, and that would put your own cursor back where
 * it was if the browser had moved it a moment before. So take in your move first.
 */
const KeepCursor = Extension.create({
  name: "keepCursor",
  // Before the extensions that redraw, so this listens first.
  priority: 1000,
  addOptions: () => ({ provider: null }),
  addProseMirrorPlugins() {
    const { provider } = this.options;
    return [
      new Plugin({
        view(view) {
          const read = () => !view.isDestroyed && view.domObserver.flush();
          const readSoon = () => setTimeout(read);
          provider.on("message", read);
          provider.awareness.on("change", readSoon);
          return {
            destroy() {
              provider.off("message", read);
              provider.awareness.off("change", readSoon);
            },
          };
        },
      }),
    ];
  },
});

function Writing({ live, canEdit, onEditor, user, ink }) {
  const editor = useEditor(
    {
      editable: canEdit,
      injectCSS: false,
      extensions: [
        // Undo comes from the shared document, so it never takes back someone else's words.
        StarterKit.configure({ undoRedo: false, link: { openOnClick: false, protocols: ["http", "https", "mailto"] }, heading: { levels: [1, 2, 3] } }),
        Placeholder.configure({ placeholder: "Start writing" }),
        KeepCursor.configure({ provider: live.provider }),
        Collaboration.configure({ document: live.document }),
        CollaborationCaret.configure({ provider: live.provider, user: { id: user.id, name: user.name, ink }, render: caret, selectionRender: (who) => ({ nodeName: "span", class: `picked ${inkOf(who.ink ?? 5)}` }) }),
      ],
      editorProps: { attributes: { class: `prose ${inkOf(ink)}`, "aria-label": "Page text", role: "textbox", "aria-multiline": "true" } },
    },
    [live],
  );
  useEffect(() => editor?.setEditable(canEdit), [editor, canEdit]);
  useEffect(() => {
    onEditor(editor);
    return () => onEditor(null);
  }, [editor, onEditor]);
  return <EditorContent editor={editor} />;
}

export function Component() {
  const { id } = useParams();
  // A new page starts from nothing, so it never shows the last one's words.
  return <OpenPage key={id} id={id} />;
}

function OpenPage({ id }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [page, setPage] = useState(null);
  const [problem, setProblem] = useState("");
  const [sharing, setSharing] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [editor, setEditor] = useState(null);

  const load = useCallback(
    () =>
      api("GET", `/pages/${id}`).then(
        (found) => (found.deleted ? setProblem("This page is in your bin. Put it back from your desk to open it.") : setPage(found)),
        (error) => (error.status === 0 ? undefined : setProblem(error.message)),
      ),
    [id],
  );
  useEffect(() => void load(), [load]);
  const { live, synced, online, unsaved, here } = useLive(id, load);
  // Someone new has arrived: fetch the list of people again.
  const strangers = page && here.some((person) => person.name && !page.people.some((known) => known.id === person.id && known.name === person.name));
  useEffect(() => {
    if (strangers) load();
  }, [strangers, load]);

  if (problem) {
    return (
      <div className="door">
        <main className="paper">
          <h1>This page isn't open to you</h1>
          <p>{problem}</p>
          <Link to="/desk">Go to your desk</Link>
        </main>
      </div>
    );
  }
  const me = page?.people.find((person) => person.id === user.id);
  const canEdit = Boolean(page) && page.can !== "view";
  const status = !online ? "Offline. Your words are safe while this tab is open." : unsaved ? "Saving" : canEdit ? "Saved" : "You can read this page";
  const others = here.filter((person) => person.id !== user.id && person.name);

  return (
    <div className="page">
      <header className="top">
        <Link to="/desk" viewTransition className="brand" aria-label="Back to your desk">
          <Logo />
        </Link>
        {live && synced && <Title document={live.document} canEdit={canEdit} />}
        <p className="status" role="status" data-offline={!online}>
          {synced ? status : "Opening"}
        </p>
        <nav>
          <ul className="here" aria-label="Also here now">
            {others.map((person) => (
              <li key={person.id} className={inkOf(person.ink)} title={person.name}>
                {person.name}
              </li>
            ))}
          </ul>
          {canEdit && (
            <button type="button" className="quiet" aria-pressed={replaying} disabled={!synced} onClick={() => setReplaying(!replaying)}>
              {replaying ? "Back to writing" : "Replay"}
            </button>
          )}
          <button type="button" className="main" disabled={!page} onClick={() => setSharing(true)}>
            Share
          </button>
          <Menu label="More" items={[["Save as Markdown", () => editor && save(live.document.getMap("meta").get("title") ?? "", toMarkdown(editor.getJSON()))], ["Print", () => window.print()]]} />
        </nav>
      </header>
      <main>
        {live && synced && <Heading document={live.document} />}
        {replaying && (
          <ReplayView
            id={id}
            people={page.people}
            onRestore={(document) => {
              editor.commands.setContent(yXmlFragmentToProsemirrorJSON(document.getXmlFragment("default")));
              setReplaying(false);
            }}
          />
        )}
        <div className="paper writing" hidden={replaying} style={{ viewTransitionName: "paper" }}>
          {live && synced && page && <Writing live={live} canEdit={canEdit} onEditor={setEditor} user={user} ink={me?.ink ?? 0} />}
        </div>
        {canEdit && editor && !replaying && <Tools editor={editor} />}
      </main>
      {sharing && <Share page={page} reload={load} onClose={() => setSharing(false)} onLeave={() => navigate("/desk", { replace: true })} />}
    </div>
  );
}

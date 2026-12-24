import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useViewTransitionState } from "react-router-dom";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { ago } from "../lib/time";
import { Dialog } from "../parts/Dialog";
import { Menu } from "../parts/Menu";
import { Logo } from "../parts/Pencil";

/** Sheets never lie perfectly straight. Each keeps its own small tilt. */
const tilt = (id) => ((id.charCodeAt(0) * 7 + id.charCodeAt(3) * 13) % 50) / 14 - 1.75;

function Sheet({ page, act }) {
  const to = `/p/${page.id}`;
  const opening = useViewTransitionState(to);
  const name = page.title || "Untitled page";
  const own = page.can === "own";
  return (
    <motion.li layout initial={{ opacity: 0, y: -60, rotate: 9 }} animate={{ opacity: 1, y: 0, rotate: tilt(page.id) }} exit={{ opacity: 0, y: 160, rotate: 14 }} whileHover={{ rotate: 0, y: -6 }} transition={{ type: "spring", stiffness: 260, damping: 24 }}>
      <Link to={to} viewTransition className="paper sheet" style={opening ? { viewTransitionName: "paper" } : undefined} aria-label={name}>
        <div className="small-copy" aria-hidden="true">
          {page.excerpt.length ? page.excerpt.map((line, i) => <p key={i} className={line.kind}>{line.text}</p>) : <p className="empty">Nothing written yet</p>}
        </div>
      </Link>
      <div className="label">
        <strong>{name}</strong>
        <small>
          {own ? (page.people > 1 ? `${page.people} people` : "Only you") : `From ${page.owner}`}, {ago(page.updatedAt)}
        </small>
        <Menu
          label={`Actions for ${name}`}
          items={[own && ["Rename", () => act("rename", page)], ["Make a copy", () => act("copy", page)], own ? ["Move to the bin", () => act("bin", page)] : ["Leave this page", () => act("leave", page)]]}
        />
      </div>
    </motion.li>
  );
}

export function Component() {
  const { user, temporary, signOut } = useSession();
  const navigate = useNavigate();
  const file = useRef(null);
  const [pages, setPages] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const wanted = useDeferredValue(search.trim().toLowerCase());
  const [renaming, setRenaming] = useState(null);
  const [binned, setBinned] = useState(null);
  const [showBin, setShowBin] = useState(false);
  const [over, setOver] = useState(false);
  const [emptying, setEmptying] = useState(null);

  const load = useCallback(() => api("GET", "/pages").then(({ pages }) => { setPages(pages); setError(""); }, (failure) => setError(failure.message)), []);
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  const attempt = async (work) => {
    setError("");
    try {
      await work();
    } catch (failure) {
      setError(failure.message);
    }
  };
  // Leave the desk first: it sends anyone who is signed out to the sign-in page.
  const leave = () => signOut(() => navigate("/"));
  const create = (body) => attempt(async () => navigate(`/p/${(await api("POST", "/pages", body)).id}`, { viewTransition: true }));
  const bin = (page, deleted) =>
    attempt(async () => {
      await api("PATCH", `/pages/${page.id}`, { deleted });
      setBinned(deleted ? page : null);
      await load();
    });
  const act = (what, page) =>
    ({
      rename: () => setRenaming(page),
      copy: () => attempt(async () => { await api("POST", "/pages", { copy: page.id }); await load(); }),
      bin: () => bin(page, true),
      leave: () => attempt(async () => { await api("DELETE", `/pages/${page.id}/people/${user.id}`); await load(); }),
    })[what]();

  async function bring(chosen) {
    if (!chosen) return;
    if (!/\.(txt|md)$/i.test(chosen.name)) return setError("Choose a .txt or .md file.");
    if (chosen.size > 900_000) return setError("That file is too big. The most is about 900 KB.");
    create({ name: chosen.name, text: await chosen.text() });
  }

  const matches = (page) => !wanted || `${page.title} ${page.excerpt.map((line) => line.text).join(" ")}`.toLowerCase().includes(wanted);
  const live = pages?.filter((page) => !page.deletedAt) ?? [];
  const inBin = pages?.filter((page) => page.deletedAt) ?? [];
  const groups = [
    ["Your pages", live.filter((page) => page.can === "own" && matches(page))],
    ["Shared with you", live.filter((page) => page.can !== "own" && matches(page))],
  ];

  return (
    <div
      className="desk"
      data-over={over}
      onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setOver(true); } }}
      onDragLeave={(event) => event.currentTarget.contains(event.relatedTarget) || setOver(false)}
      onDrop={(event) => { event.preventDefault(); setOver(false); bring(event.dataTransfer.files[0]); }}
    >
      <header className="top">
        <Link to="/" className="brand">
          <Logo />
          Docly
        </Link>
        <nav>
          {live.length > 4 && <input type="search" placeholder="Find a page" aria-label="Find a page" value={search} onChange={(event) => setSearch(event.target.value)} />}
          <Menu label={`${user.name}: your account`} items={[user.guest && ["Make an account", () => navigate("/sign-up")], [user.guest ? "Leave as a guest" : "Sign out", () => (user.guest ? setEmptying("guest") : attempt(leave))]]}>
            {user.name}
          </Menu>
        </nav>
      </header>
      <main>
        <h1>{user.guest ? "Your desk" : `${user.name}’s desk`}</h1>
        {user.guest && (
          <p className="notice">
            You're a guest, so these pages open only in this browser. <Link to="/sign-up">Make an account</Link> to reach them anywhere.
          </p>
        )}
        {temporary && <p className="notice">This is a demo server. It forgets every page when it restarts, so save a copy of anything you want to keep.</p>}
        <p role="alert">{error}</p>
        {pages &&
          groups.map(([title, group], i) => (
            <section key={title} aria-label={title}>
              {(i === 1 || live.some((page) => page.can !== "own")) && group.length > 0 && <h2>{title}</h2>}
              <ul className="sheets">
                {i === 0 && !wanted && (
                  <li className="fresh">
                    <button type="button" className="paper sheet" onClick={() => create()}>
                      <span>New page</span>
                    </button>
                    <button type="button" className="quiet" onClick={() => file.current.click()}>
                      Bring in a file
                    </button>
                    <input ref={file} type="file" accept=".txt,.md" hidden onChange={(event) => { bring(event.target.files[0]); event.target.value = ""; }} />
                  </li>
                )}
                <AnimatePresence initial={false}>
                  {group.map((page) => (
                    <Sheet key={page.id} page={page} act={act} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        {wanted && !groups.some(([, group]) => group.length) && <p className="notice">No page mentions “{search.trim()}”.</p>}
        {inBin.length > 0 && (
          <section className="bin">
            <button type="button" className="quiet" aria-expanded={showBin} onClick={() => setShowBin(!showBin)}>
              Bin ({inBin.length})
            </button>
            {showBin && (
              <>
                <p>Pages here are deleted for good after 30 days.</p>
                <ul>
                  {inBin.map((page) => (
                    <li key={page.id}>
                      <span>{page.title || "Untitled page"}</span>
                      <button type="button" onClick={() => bin(page, false)}>
                        Put back
                      </button>
                      <button type="button" className="quiet" onClick={() => setEmptying(page)}>
                        Delete for good
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </main>
      <AnimatePresence>
        {binned && (
          <motion.div className="toast" role="status" initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 120 }}>
            “{binned.title || "Untitled page"}” is in the bin.
            <button type="button" onClick={() => bin(binned, false)}>
              Put it back
            </button>
            <button type="button" className="quiet" onClick={() => setBinned(null)}>
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {renaming && (
        <Dialog title="Rename the page" onClose={() => setRenaming(null)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const title = new FormData(event.target).get("title");
              attempt(async () => { await api("PATCH", `/pages/${renaming.id}`, { title }); setRenaming(null); await load(); });
            }}
          >
            <label className="field">
              Title
              <input name="title" defaultValue={renaming.title} maxLength={200} autoFocus />
            </label>
            <button className="main">Rename</button>
          </form>
        </Dialog>
      )}
      {emptying && (
        <Dialog title={emptying === "guest" ? "Leave as a guest?" : "Delete for good?"} onClose={() => setEmptying(null)}>
          <p>{emptying === "guest" ? "Nobody can open a guest's pages afterwards, not even you. Make an account first to keep them." : `“${emptying.title || "Untitled page"}” and its history can't be brought back.`}</p>
          <button
            type="button"
            className="danger"
            onClick={() =>
              attempt(async () => {
                if (emptying === "guest") return leave();
                await api("DELETE", `/pages/${emptying.id}`);
                setEmptying(null);
                await load();
              })
            }
          >
            {emptying === "guest" ? "Leave" : "Delete for good"}
          </button>
        </Dialog>
      )}
    </div>
  );
}

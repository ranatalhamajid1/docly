import { useState } from "react";
import { api } from "../lib/api";
import { inkOf } from "../lib/history";
import { useSession } from "../lib/session";
import { Dialog } from "./Dialog";

const CHOICES = [
  [null, "Off"],
  ["edit", "Can edit"],
  ["view", "Can read"],
];

export function Share({ page, reload, onClose, onLeave }) {
  const { user, setUser } = useSession();
  const [note, setNote] = useState("");
  const own = page.can === "own";
  const address = page.link && `${location.origin}/join/${page.link.token}`;

  const attempt = async (work, done = "") => {
    setNote("");
    try {
      await work();
      await reload();
      setNote(done);
    } catch (error) {
      setNote(error.message);
    }
  };

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setNote("Link copied.");
    } catch {
      setNote("Your browser didn't allow copying. Select the link and copy it.");
    }
  }

  return (
    <Dialog title="Share this page" onClose={onClose}>
      {own && (
        <fieldset className="choice">
          <legend>Anyone with the link</legend>
          <div>
            {CHOICES.map(([can, label]) => (
              <label key={label}>
                <input type="radio" name="can" checked={(page.link?.can ?? null) === can} onChange={() => attempt(() => api("PUT", `/pages/${page.id}/link`, { can }), can ? "" : "The old link no longer works.")} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {address && (
        <div className="address">
          <input readOnly value={address} aria-label="Link to this page" onFocus={(event) => event.target.select()} />
          <button type="button" className="main" onClick={copy}>
            Copy link
          </button>
        </div>
      )}
      <p role="status">{note}</p>
      <h3>On this page</h3>
      <ul className="people">
        {page.people.map((person) => (
          <li key={person.id}>
            <span className={`dot ${inkOf(person.ink)}`} />
            <span>
              {person.name}
              {person.id === user.id && " (you)"}
            </span>
            {person.can === "own" || !own ? (
              <small>{{ own: "Owner", edit: "Can edit", view: "Can read" }[person.can]}</small>
            ) : (
              <>
                <select value={person.can} aria-label={`What ${person.name} can do`} onChange={(event) => attempt(() => api("PATCH", `/pages/${page.id}/people/${person.id}`, { can: event.target.value }))}>
                  <option value="edit">Can edit</option>
                  <option value="view">Can read</option>
                </select>
                <button type="button" className="quiet" aria-label={`Remove ${person.name}`} onClick={() => attempt(() => api("DELETE", `/pages/${page.id}/people/${person.id}`), `${person.name} can't open this page any more.`)}>
                  Remove
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form
        className="rename"
        onSubmit={(event) => {
          event.preventDefault();
          const name = new FormData(event.target).get("name");
          attempt(async () => setUser((await api("PATCH", "/me", { name })).user), "Your name is changed.");
        }}
      >
        <label className="field">
          Your name on the page
          <input name="name" defaultValue={user.name} maxLength={40} required />
        </label>
        <button>Change</button>
      </form>
      {!own && (
        <button type="button" className="quiet" onClick={() => attempt(async () => { await api("DELETE", `/pages/${page.id}/people/${user.id}`); onLeave(); })}>
          Leave this page
        </button>
      )}
    </Dialog>
  );
}

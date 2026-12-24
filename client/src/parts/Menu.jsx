import { useEffect, useRef, useState } from "react";

/** A button with a short list of actions. items: [label, action] pairs; empty ones are left out. */
export function Menu({ label, items, children }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return;
    root.current.querySelector("ul button")?.focus();
    const away = (event) => !root.current.contains(event.target) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  function keys(event) {
    const all = [...root.current.querySelectorAll("ul button")];
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === "Escape") {
      setOpen(false);
      button.current.focus();
    } else if (step && open) {
      event.preventDefault();
      all.at((all.indexOf(document.activeElement) + step) % all.length).focus();
    }
  }
  return (
    <div className="menu" ref={root} onKeyDown={keys} onBlur={(event) => event.relatedTarget && !root.current.contains(event.relatedTarget) && setOpen(false)}>
      <button type="button" ref={button} className="quiet" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {children ?? (
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="4" cy="10" r="1.7" />
            <circle cx="10" cy="10" r="1.7" />
            <circle cx="16" cy="10" r="1.7" />
          </svg>
        )}
      </button>
      {open && (
        <ul>
          {items.filter(Boolean).map(([name, action]) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  button.current.focus();
                  action();
                }}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

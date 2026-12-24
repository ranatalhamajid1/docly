import { useEffect, useId, useRef } from "react";

export function Dialog({ title, onClose, children }) {
  const dialog = useRef(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="paper" aria-labelledby={id} onClose={onClose} onPointerDown={(event) => event.target === dialog.current && dialog.current.close()}>
      <div>
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="quiet" onClick={() => dialog.current.close()}>
            Close
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

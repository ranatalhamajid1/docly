import { useEffect, useRef, useState } from "react";

/**
 * Runs `saveFn` automatically a fixed interval after the last change,
 * and exposes status so the UI can render an autosave indicator.
 */
export function useAutosave(saveFn, { intervalMs = 5000 } = {}) {
  const [status, setStatus] = useState("idle"); // idle | pending | saving | saved | error
  const timeoutRef = useRef(null);
  const savingRef = useRef(false);

  const scheduleSave = () => {
    setStatus("pending");
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(runSave, intervalMs);
  };

  const runSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setStatus("saving");
    try {
      await saveFn();
      setStatus("saved");
    } catch {
      setStatus("error");
    } finally {
      savingRef.current = false;
    }
  };

  const saveNow = async () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    await runSave();
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return { status, scheduleSave, saveNow };
}

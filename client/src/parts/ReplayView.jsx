import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { inkOf, Replay } from "../lib/history";
import { clock } from "../lib/time";
import { Marked, Track } from "./Marked";

const bytes = (text) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

export function ReplayView({ id, people, onRestore }) {
  const [edits, setEdits] = useState(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const replay = useMemo(() => edits && new Replay(edits), [edits]);

  useEffect(() => {
    api("GET", `/pages/${id}/history`).then(
      ({ edits }) => {
        setEdits(edits.map((edit) => ({ ...edit, change: bytes(edit.change) })));
        setStep(edits.length);
      },
      (failure) => setError(failure.message),
    );
  }, [id]);

  // The whole page plays in 12 seconds at most, however long it took to write.
  useEffect(() => {
    if (!playing) return;
    if (step >= edits.length) return void setPlaying(false);
    const timer = setTimeout(() => setStep(step + Math.ceil(edits.length / 240)), Math.min(400, 12_000 / edits.length));
    return () => clearTimeout(timer);
  }, [playing, step, edits]);

  if (error) return <p className="notice" role="alert">{error}</p>;
  if (!edits) return <p className="notice">Fetching the history</p>;
  const at = Math.min(step, edits.length);
  const writers = people.filter((person) => edits.some((edit) => edit.by === person.id));
  return (
    <>
      <div className="paper writing">
        <Marked blocks={replay.goTo(at)} people={people} />
      </div>
      <div className="replay-bar">
        <Track edits={edits} people={people} step={at} onStep={(next) => { setPlaying(false); setStep(next); }} />
        <div>
          <button
            type="button"
            className="main"
            onClick={() => {
              if (!playing && at === edits.length) setStep(1);
              setPlaying(!playing);
            }}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <p>
            {clock(edits[at - 1].at)}
            <span className="key">
              {writers.map((person) => (
                <span key={person.id} className={inkOf(person.ink)}>
                  {person.name}
                </span>
              ))}
            </span>
          </p>
          <button type="button" className="quiet" disabled={at === edits.length} onClick={() => onRestore(replay.doc)}>
            Go back to this version
          </button>
        </div>
      </div>
    </>
  );
}

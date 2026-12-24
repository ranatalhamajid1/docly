import { inkOf } from "../lib/history";

const TAGS = { heading1: "h2", heading2: "h3", heading3: "h4", code: "pre" };

/** A page with everyone's words in their own colour, and deleted words struck through. */
export function Marked({ blocks, people }) {
  const ink = (by) => inkOf(people.find((person) => person.id === by)?.ink ?? 5);
  let number = 0;
  return (
    <div className="marked prose">
      {blocks.map((block) => {
        if (block.kind === "rule") return <hr key={block.key} />;
        const Tag = TAGS[block.kind] ?? "p";
        number = block.kind === "number" ? (block.deleted ? number : number + 1) : 0;
        return (
          <Tag key={block.key} className={block.kind} data-number={block.kind === "number" ? `${number}.` : undefined}>
            {block.runs.map((run, i) => {
              const Word = run.deleted ? "del" : "span";
              return (
                <Word key={i} className={`${ink(run.by)}${run.bold ? " bold" : ""}${run.italic ? " italic" : ""}`}>
                  {run.text}
                </Word>
              );
            })}
          </Tag>
        );
      })}
    </div>
  );
}

/** One pencil line for the whole history, in the colour of whoever was writing. */
export function Track({ edits, people, step, onStep }) {
  const ink = (by) => inkOf(people.find((person) => person.id === by)?.ink ?? 5);
  const parts = [];
  for (const [i, { by }] of edits.entries()) {
    if (parts.at(-1)?.by === by) parts.at(-1).end = i + 1;
    else parts.push({ by, start: i, end: i + 1 });
  }
  return (
    <div className="track">
      <svg viewBox={`0 0 ${edits.length} 1`} preserveAspectRatio="none" aria-hidden="true">
        {parts.map((part) => (
          <g key={part.start} className={ink(part.by)}>
            <rect className="to-come" x={part.start} width={part.end - part.start} y="0.35" height="0.3" />
            <rect x={part.start} width={Math.max(0, Math.min(part.end, step) - part.start)} height="1" />
          </g>
        ))}
      </svg>
      {onStep && <input type="range" min="1" max={edits.length} value={step} aria-label="Point in the page's history" onChange={(event) => onStep(Number(event.target.value))} />}
    </div>
  );
}

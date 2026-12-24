/* The red and blue pencil editors use, sharpened at both ends.
   Its red point is at x = 0 and its blue point at x = LENGTH. */
export const LENGTH = 640;

function Half({ colour }) {
  return (
    <>
      <path className="wood" d="M0 13 58 0v26z" />
      <path className={`lead-${colour}`} d="M0 13 19 8.7v8.6z" />
      <path className={`side-${colour}`} d="M58 0H320V26H58q-9-3.2 0-7.6-9-3.8 0-10.8-8-4 0-7.6z" />
      <path className="light" d="M56 0H320V7.6H56q-7-4 2-7.6z" />
      <path className="shade" d="M56 18.4H320V26H58q-9-3.2-2-7.6z" />
    </>
  );
}

export function Pencil({ className = "", ref }) {
  return (
    <svg ref={ref} className={`pencil ${className}`} viewBox={`0 0 ${LENGTH} 26`} aria-hidden="true">
      <Half colour="red" />
      <g transform={`rotate(180 ${LENGTH / 2} 13)`}>
        <Half colour="blue" />
      </g>
      <text x={LENGTH / 2} y="17">
        DOCLY
      </text>
    </svg>
  );
}

export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <g transform="rotate(-45 16 16)">
        <path className="lead-red" d="M-3 16 5 11.5h11v9H5z" />
        <path className="lead-blue" d="M35 16l-8-4.5H16v9h11z" />
      </g>
    </svg>
  );
}

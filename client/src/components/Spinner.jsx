export default function Spinner({ label }) {
  return (
    <div className="flex flex-col items-center gap-3 text-ink-soft">
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-accent-soft border-t-accent"
        role="status"
        aria-label={label || "Loading"}
      />
      {label && <p className="text-sm font-medium">{label}</p>}
    </div>
  );
}

import { useNavigate } from "react-router-dom";
import { formatRelativeTime } from "../utils/formatDate";

export default function DocumentCard({ doc, isOwner, onRename, onShare, onDelete }) {
  const navigate = useNavigate();

  return (
    <div className="card group flex flex-col justify-between p-4 transition hover:border-accent-ring hover:shadow-md">
      <button
        onClick={() => navigate(`/documents/${doc.id}`)}
        className="flex flex-1 flex-col items-start text-left"
      >
        <div className="mb-3 flex h-24 w-full items-center justify-center rounded-lg bg-accent-soft">
          <svg width="28" height="28" viewBox="0 0 16 16" fill="none">
            <rect x="2" y="1.5" width="12" height="13" rx="1.5" className="fill-white" stroke="#4338CA" strokeWidth="0.6" />
            <rect x="4.2" y="4.5" width="7.6" height="1.1" rx="0.55" fill="#4338CA" />
            <rect x="4.2" y="7" width="7.6" height="1.1" rx="0.55" fill="#A5B4FC" />
            <rect x="4.2" y="9.5" width="4.5" height="1.1" rx="0.55" fill="#A5B4FC" />
          </svg>
        </div>
        <h3 className="line-clamp-1 w-full font-display text-sm font-semibold text-ink">
          {doc.title}
        </h3>
        <p className="mt-1 text-xs text-ink-faint">
          {isOwner ? "You" : doc.ownerName} &middot; {formatRelativeTime(doc.updatedAt)}
        </p>
        {!isOwner && (
          <span className="mt-2 inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
            Shared with you
          </span>
        )}
      </button>

      <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3">
        <button className="btn btn-secondary flex-1 !py-1.5 text-xs" onClick={() => navigate(`/documents/${doc.id}`)}>
          Open
        </button>
        {isOwner && (
          <>
            <button
              className="btn btn-ghost !p-1.5"
              title="Rename"
              onClick={() => onRename(doc)}
            >
              <PencilIcon />
            </button>
            <button className="btn btn-ghost !p-1.5" title="Share" onClick={() => onShare(doc)}>
              <ShareIcon />
            </button>
            <button
              className="btn btn-danger !p-1.5"
              title="Delete"
              onClick={() => onDelete(doc)}
            >
              <TrashIcon />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function PencilIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M14.2 3.8a1.7 1.7 0 0 1 2.4 2.4L6.5 16.3l-3.3.8.8-3.3 10.2-10Z" strokeLinejoin="round" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="15" cy="5" r="2.2" />
      <circle cx="5" cy="10" r="2.2" />
      <circle cx="15" cy="15" r="2.2" />
      <path d="M6.9 8.9 13 5.9M6.9 11.1 13 14.1" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 6h12M8 6V4.5A1.5 1.5 0 0 1 9.5 3h1A1.5 1.5 0 0 1 12 4.5V6m-6.5 0 .6 9.4A1.5 1.5 0 0 0 7.6 17h4.8a1.5 1.5 0 0 0 1.5-1.6L14.5 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

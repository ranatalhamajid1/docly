import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function Header({ right }) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="1.5" width="12" height="13" rx="1.5" fill="white" />
              <rect x="4.2" y="4.5" width="7.6" height="1.3" rx="0.65" fill="#4338CA" />
              <rect x="4.2" y="7.3" width="7.6" height="1.3" rx="0.65" fill="#A5B4FC" />
              <rect x="4.2" y="10.1" width="4.5" height="1.3" rx="0.65" fill="#A5B4FC" />
            </svg>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-ink">Docly</span>
        </Link>

        <div className="flex items-center gap-3">
          {right}
          {user && (
            <div className="flex items-center gap-3 border-l border-border pl-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold leading-tight text-ink">{user.name}</p>
                <p className="text-xs leading-tight text-ink-faint">{user.email}</p>
              </div>
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent"
                title={user.name}
              >
                {user.name?.[0]?.toUpperCase() || "U"}
              </div>
              <button className="btn btn-ghost" onClick={logout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

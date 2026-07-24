import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../hooks/useAuth";

const DEMO_USERS = [
  { email: "talha@test.com", password: "123456" },
  { email: "reviewer@test.com", password: "123456" },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (user) {
    const redirectTo = location.state?.from?.pathname || "/";
    return <Navigate to={redirectTo} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email.trim(), password);
      toast.success("Welcome back!");
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demo) {
    setEmail(demo.email);
    setPassword(demo.password);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/25">
            <svg width="22" height="22" viewBox="0 0 20 20" fill="none">
              <rect x="3" y="2" width="14" height="16" rx="2" fill="white" />
              <rect x="5.5" y="6" width="9" height="1.6" rx="0.8" fill="#4338CA" />
              <rect x="5.5" y="9.4" width="9" height="1.6" rx="0.8" fill="#A5B4FC" />
              <rect x="5.5" y="12.8" width="5.5" height="1.6" rx="0.8" fill="#A5B4FC" />
            </svg>
          </span>
          <h1 className="font-display text-2xl font-bold text-ink">Docly</h1>
          <p className="mt-1 text-sm text-ink-soft">Write, format, and share documents together.</p>
        </div>

        <div className="card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-soft">Email</label>
              <input
                type="email"
                required
                autoFocus
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-soft">Password</label>
              <input
                type="password"
                required
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-xs font-medium text-danger">{error}</p>}
            <button type="submit" className="btn btn-primary w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>

        <div className="mt-5 rounded-xl border border-dashed border-border-strong bg-surface p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
            Demo accounts
          </p>
          <div className="space-y-1.5">
            {DEMO_USERS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                onClick={() => fillDemo(demo)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-surface-muted"
              >
                <span className="font-medium text-ink">{demo.email}</span>
                <span className="text-ink-faint">password: {demo.password}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

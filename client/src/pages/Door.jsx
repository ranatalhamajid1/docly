import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { Logo } from "../parts/Pencil";

function Field({ label, hint, ...input }) {
  return (
    <label className="field">
      {label}
      <input required {...input} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Frame({ title, children }) {
  return (
    <div className="door">
      <header>
        <Link to="/" className="brand">
          <Logo />
          Docly
        </Link>
      </header>
      <main className="paper">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}

function useSend(work) {
  const [state, setState] = useState({ busy: false, error: "" });
  return {
    ...state,
    async send(event) {
      event.preventDefault();
      setState({ busy: true, error: "" });
      try {
        await work(Object.fromEntries(new FormData(event.target)));
      } catch (error) {
        setState({ busy: false, error: error.message });
      }
    },
  };
}

function Account({ making, after }) {
  const { user, setUser } = useSession();
  const { busy, error, send } = useSend(async (details) => {
    const made = await api("POST", making ? "/users" : "/session", details);
    setUser(made.user);
    await after();
  });
  return (
    <form onSubmit={send}>
      {making && <Field label="Your name" name="name" autoComplete="name" maxLength={40} defaultValue={user?.guest && user.name !== "Guest" ? user.name : ""} hint="People see it next to your cursor." />}
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Password" name="password" type="password" autoComplete={making ? "new-password" : "current-password"} minLength={making ? 10 : undefined} hint={making ? "10 characters or more." : undefined} />
      <p role="alert">{error}</p>
      <button className="main" disabled={busy}>
        {making ? "Make my account" : "Sign in"}
      </button>
    </form>
  );
}

export function SignIn({ making }) {
  const { user } = useSession();
  const navigate = useNavigate();
  if (user && !user.guest) return <Navigate to="/desk" replace />;
  return (
    <Frame title={making ? (user ? "Keep your pages" : "Make an account") : "Sign in"}>
      {making && user && <p>Add an email and password, and the pages you made as a guest will be here on any device.</p>}
      <Account key={String(making)} making={making} after={() => navigate("/desk", { replace: true })} />
      <p className="other">{making ? <Link to="/sign-in">I have an account</Link> : <Link to="/sign-up">Make an account</Link>}</p>
    </Frame>
  );
}

export function Join() {
  const { token } = useParams();
  const { user, beGuest, error: offline } = useSession();
  const navigate = useNavigate();
  const [invite, setInvite] = useState(null);
  const [wrong, setWrong] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    api("GET", `/invites/${encodeURIComponent(token)}`).then(setInvite, (error) => setWrong(error.message));
  }, [token]);

  const enter = async () => {
    const { id } = await api("POST", `/invites/${encodeURIComponent(token)}`);
    navigate(`/p/${id}`, { replace: true, viewTransition: true });
  };
  const { busy, error, send } = useSend(async ({ name }) => {
    if (!user) await beGuest(name);
    await enter();
  });

  if (wrong || offline) {
    return (
      <Frame title="This link doesn't open">
        <p>{wrong || offline}</p>
        <Link to="/">Go to the front page</Link>
      </Frame>
    );
  }
  if (!invite || user === undefined) return <Frame title="Opening the page" />;
  return (
    <Frame title={invite.title || "Untitled page"}>
      <p>
        {invite.owner} is asking you to {invite.can === "edit" ? "write on" : "read"} this page.
      </p>
      {signingIn ? (
        <Account after={enter} />
      ) : (
        <form onSubmit={send}>
          {!user && <Field label="Your name" name="name" autoComplete="name" maxLength={40} hint="The others will see it." autoFocus />}
          <p role="alert">{error}</p>
          <button className="main" disabled={busy}>
            {user ? `Open as ${user.name}` : "Open the page"}
          </button>
        </form>
      )}
      {!user && (
        <p className="other">
          <button type="button" className="quiet" onClick={() => setSigningIn(!signingIn)}>
            {signingIn ? "Open it as a guest" : "I have an account"}
          </button>
        </p>
      )}
    </Frame>
  );
}

import { useEffect, useState } from "react";
import { createBrowserRouter, Link, Navigate, Outlet, RouterProvider, ScrollRestoration, useRouteError } from "react-router-dom";
import { useSession } from "./lib/session";

function Notice({ title, children }) {
  return (
    <div className="door">
      <main className="paper">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}

function Broken() {
  console.error(useRouteError());
  return (
    <Notice title="This page didn't load">
      <p>Docly may have been updated while you had it open.</p>
      <button className="main" onClick={() => location.reload()}>
        Load it again
      </button>
    </Notice>
  );
}

/** Pages that need someone to be signed in. */
function Inside() {
  const { user, error, check } = useSession();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  if (user) return <Outlet />;
  if (user === null) return <Navigate to="/sign-in" replace />;
  if (error) {
    return (
      <Notice title="Docly isn't answering">
        <p>{error}</p>
        <button className="main" onClick={check}>
          Try again
        </button>
      </Notice>
    );
  }
  return slow ? (
    <Notice title="Waking the server">
      <p>It goes to sleep when nobody is writing. This can take up to a minute.</p>
    </Notice>
  ) : null;
}

const router = createBrowserRouter([
  {
    element: (
      <>
        <ScrollRestoration />
        <Outlet />
      </>
    ),
    errorElement: <Broken />,
    hydrateFallbackElement: <></>,
    children: [
      { path: "/", lazy: () => import("./pages/Welcome") },
      { path: "/sign-in", lazy: async () => ({ Component: (await import("./pages/Door")).SignIn }) },
      {
        path: "/sign-up",
        lazy: async () => {
          const { SignIn } = await import("./pages/Door");
          return { element: <SignIn making /> };
        },
      },
      { path: "/join/:token", lazy: async () => ({ Component: (await import("./pages/Door")).Join }) },
      {
        element: <Inside />,
        children: [
          { path: "/desk", lazy: () => import("./pages/Desk") },
          { path: "/p/:id", lazy: () => import("./pages/Page") },
        ],
      },
      {
        path: "*",
        element: (
          <Notice title="There's no page here">
            <p>The address may be mistyped, or the page was deleted.</p>
            <Link to="/">Go to the front page</Link>
          </Notice>
        ),
      },
    ],
  },
]);

export const App = () => <RouterProvider router={router} />;

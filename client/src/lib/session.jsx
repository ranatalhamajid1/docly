import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";

const Session = createContext(null);
export const useSession = () => useContext(Session);

/** user is undefined until the server has answered, and null for someone who isn't signed in. */
export function SessionProvider({ children }) {
  const [state, setState] = useState({ user: undefined, temporary: false, error: "" });

  const check = useCallback(() => {
    setState((old) => ({ ...old, error: "" }));
    api("GET", "/me")
      .then(({ user, temporary }) => setState({ user, temporary, error: "" }))
      .catch((error) => setState((old) => ({ ...old, error: error.message })));
  }, []);
  useEffect(check, [check]);

  const value = useMemo(
    () => ({
      ...state,
      check,
      setUser: (user) => setState((old) => ({ ...old, user })),
      async signOut(leave) {
        await api("DELETE", "/session");
        await leave();
        setState((old) => ({ ...old, user: null }));
      },
      async beGuest(name) {
        const { user } = await api("POST", "/guests", name ? { name } : {});
        setState((old) => ({ ...old, user }));
      },
    }),
    [state, check],
  );
  return <Session value={value}>{children}</Session>;
}

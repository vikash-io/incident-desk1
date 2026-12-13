import { useCallback, useEffect, useMemo, useState } from "react";
import { authApi } from "../api/endpoints";
import { setUnauthorizedHandler, tokenStore } from "../api/client";
import { AuthContext } from "./contexts";

export default function AuthProvider({ children }) {
  // "checking" while a stored token is being verified, then "ready"
  const [state, setState] = useState(() => ({
    user: null,
    status: tokenStore.get() ? "checking" : "ready",
  }));

  const logout = useCallback(() => {
    tokenStore.clear();
    setState({ user: null, status: "ready" });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    let active = true;
    authApi
      .me()
      .then((user) => active && setState({ user, status: "ready" }))
      .catch(() => {
        if (!active) return;
        tokenStore.clear();
        setState({ user: null, status: "ready" });
      });
    return () => {
      active = false;
    };
  }, [logout]);

  const startSession = useCallback(({ user, token }) => {
    tokenStore.set(token);
    setState({ user, status: "ready" });
    return user;
  }, []);

  const value = useMemo(
    () => ({
      user: state.user,
      isChecking: state.status === "checking",
      login: async (credentials) => startSession(await authApi.login(credentials)),
      register: async (data) => startSession(await authApi.register(data)),
      updateUser: (user) => setState((s) => ({ ...s, user })),
      logout,
    }),
    [state, startSession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

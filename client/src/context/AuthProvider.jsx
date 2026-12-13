import { useCallback, useEffect, useMemo, useState } from "react";
import { authApi } from "../api/endpoints";
import { setUnauthorizedHandler, tokenStore } from "../api/client";
import { AuthContext } from "./contexts";

export default function AuthProvider({ children }) {
  // "checking" while a stored token is being verified, then "ready".
  // "error" = a token exists but verification was inconclusive (500 / network / other):
  // the token is preserved and the session is NOT treated as logged out.
  const [state, setState] = useState(() => ({
    user: null,
    status: tokenStore.get() ? "checking" : "ready",
  }));
  const [verifyNonce, setVerifyNonce] = useState(0);

  const logout = useCallback(() => {
    tokenStore.clear();
    setState({ user: null, status: "ready" });
  }, []);

  const retryVerification = useCallback(() => {
    setState({ user: null, status: "checking" });
    setVerifyNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    const controller = new AbortController();
    let active = true;
    authApi
      .me({ signal: controller.signal })
      .then((user) => active && setState({ user, status: "ready" }))
      .catch((err) => {
        if (!active || controller.signal.aborted || err?.name === "AbortError") return;
        if (err?.status === 401) {
          // Genuine rejection: the token is invalid or expired.
          tokenStore.clear();
          setState({ user: null, status: "ready" });
          return;
        }
        // Inconclusive (403/500/network/...): keep the token, surface a retryable state.
        setState({ user: null, status: "error" });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [logout, verifyNonce]);

  const startSession = useCallback(({ user, token }) => {
    tokenStore.set(token);
    setState({ user, status: "ready" });
    return user;
  }, []);

  const value = useMemo(
    () => ({
      user: state.user,
      isChecking: state.status === "checking",
      verificationError: state.status === "error",
      retryVerification,
      login: async (credentials) => startSession(await authApi.login(credentials)),
      register: async (data) => startSession(await authApi.register(data)),
      updateUser: (user) => setState((s) => ({ ...s, user })),
      logout,
    }),
    [state, startSession, logout, retryVerification]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

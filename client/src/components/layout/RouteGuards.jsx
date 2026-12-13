import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/contexts";
import { ErrorState, PageLoader } from "../ui/States";

/** Only for logged-in users; optionally restricted to some roles. */
export function ProtectedRoute({ roles }) {
  const { user, isChecking, verificationError, retryVerification } = useAuth();
  const location = useLocation();

  if (isChecking) return <PageLoader label="Checking your session…" />;
  // Verification was inconclusive (API unavailable / 500 / ...): do not treat the
  // user as logged out. Keep them here with a retryable error instead of /login.
  if (verificationError) {
    return (
      <ErrorState
        error={{ message: "We could not verify your session because the API is unavailable. Your login is still saved — try again." }}
        onRetry={retryVerification}
      />
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Login/register pages: send logged-in users to the app. */
export function GuestRoute() {
  const { user, isChecking } = useAuth();
  if (isChecking) return <PageLoader label="Checking your session…" />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

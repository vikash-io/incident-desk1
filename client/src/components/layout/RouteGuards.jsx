import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/contexts";
import { PageLoader } from "../ui/States";

/** Only for logged-in users; optionally restricted to some roles. */
export function ProtectedRoute({ roles }) {
  const { user, isChecking } = useAuth();
  const location = useLocation();

  if (isChecking) return <PageLoader label="Checking your session…" />;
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

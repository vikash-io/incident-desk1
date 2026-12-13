import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { LayoutDashboard, ListChecks, Users, UserCircle, LogOut, Menu, ShieldAlert, X } from "lucide-react";
import { useAuth } from "../../context/contexts";
import { canViewUsers } from "../../utils/constants";
import { Avatar, RoleBadge } from "../ui/Badges";

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const [lastPath, setLastPath] = useState(location.pathname);

  // Close the mobile menu after navigating (adjusting state during render, not in an effect)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMenuOpen(false);
  }

  const links = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/incidents", label: "Incidents", icon: ListChecks },
    ...(canViewUsers(user) ? [{ to: "/users", label: "Team", icon: Users }] : []),
    { to: "/profile", label: "Profile", icon: UserCircle },
  ];

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <ShieldAlert size={20} />
          </span>
          <span className="brand-name">IncidentDesk</span>
          <button className="icon-btn sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="nav" aria-label="Main">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-user">
          <Avatar name={user.name} size={34} />
          <div className="sidebar-user-info">
            <strong>{user.name}</strong>
            <RoleBadge role={user.role} />
          </div>
          <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      {menuOpen && <div className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <div className="main-column">
        <header className="mobile-topbar">
          <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <span className="brand-name">IncidentDesk</span>
          <Avatar name={user.name} />
        </header>
        <main id="main" className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

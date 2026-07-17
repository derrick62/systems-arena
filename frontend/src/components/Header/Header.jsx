import React, { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BookOpenCheck,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MonitorPlay,
  RefreshCw,
  ScrollText,
  Siren,
  UserCircle,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import NotificationBell from "../Notifications/NotificationBell";
import ThemeControl from "../ThemeControl/ThemeControl";
import "./Header.css";

/**
 * Shared player-facing navigation.
 *
 * Desktop keeps the original top navigation. Mobile uses a persistent
 * bottom navigation for the three primary player destinations so the main
 * routes stay thumb-accessible instead of being hidden behind a hamburger.
 *
 * Account/session actions remain in the avatar menu because they are not
 * primary destinations. This keeps the bottom navigation focused and avoids
 * turning it into a miscellaneous action drawer.
 */
const APP_BRAND = "Systems Arena";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/scenarios", label: "Scenarios", icon: Siren },
  { to: "/activity", label: "Activity", icon: Activity },
];

const Header = ({ title = APP_BRAND, onRefresh }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const sectionTitle = title && title !== APP_BRAND ? title : "";

  /**
   * Mobile bottom navigation is for moving between normal player sections.
   * Focused workspaces hide it so it does not compete with Run/Submit,
   * in-arena controls, or full-height coding layouts.
   *
   * If your route names change later, this is the only place that should need
   * adjustment. The desktop header navigation is not affected by this flag.
   */
  const hideMobileBottomNav =
    location.pathname.startsWith("/incidents/") ||
    location.pathname.startsWith("/orientation");

  const handleNavigate = useCallback((path) => {
    setUserMenuOpen(false);
    navigate(path);
  }, [navigate]);

  const handleRefresh = useCallback(() => {
    setUserMenuOpen(false);
    if (onRefresh) onRefresh();
  }, [onRefresh]);

  const handleLogout = useCallback(() => {
    setUserMenuOpen(false);
    logout();
  }, [logout]);

  const handleUserMenuToggle = useCallback(() => {
    setUserMenuOpen((open) => !open);
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return undefined;

    const handlePointerDown = (event) => {
      if (userMenuRef.current?.contains(event.target)) return;
      setUserMenuOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen]);

  return (
    <>
      <header className="app-header">
        <div className="app-header-left">
          <div className="app-brand-group">
            <button
              className="app-brand"
              onClick={() => handleNavigate("/dashboard")}
              aria-label="Go to dashboard"
            >
              {APP_BRAND}
            </button>
            {sectionTitle && <span className="app-section-label">{sectionTitle}</span>}
          </div>

          <nav className="app-header-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `app-nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="app-header-right">
          <ThemeControl compact />
          <NotificationBell />
          <div className="app-user-menu-wrap" ref={userMenuRef}>
            <button
              className="app-user-menu-trigger"
              onClick={handleUserMenuToggle}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              aria-label="Open account menu"
            >
              <span className="app-user-avatar">
                {String(user?.username || "P").slice(0, 1).toUpperCase()}
              </span>
              <span className="app-user-name">{user?.username || "Player"}</span>
              <ChevronDown
                size={14}
                className="app-account-chevron"
                aria-hidden="true"
              />
            </button>

            {userMenuOpen && (
              <div className="app-user-menu" role="menu">
                <span className="app-menu-section-label">Account</span>
                <button onClick={() => handleNavigate("/profile")} role="menuitem">
                  <UserCircle size={15} aria-hidden="true" />
                  Profile
                </button>
                <button onClick={() => handleNavigate("/orientation")} role="menuitem">
                  <BookOpenCheck size={15} aria-hidden="true" />
                  Platform Guide
                </button>
                <button onClick={() => handleNavigate("/legal")} role="menuitem">
                  <ScrollText size={15} aria-hidden="true" />
                  Terms & Privacy
                </button>
                {user?.is_admin && (
                  <>
                    <span className="app-menu-section-label">Mode</span>
                    <button onClick={() => handleNavigate("/admin")} role="menuitem">
                      <MonitorPlay size={15} aria-hidden="true" />
                      Admin Console
                    </button>
                  </>
                )}
                <button className="danger" onClick={handleLogout} role="menuitem">
                  <LogOut size={15} aria-hidden="true" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/*
        Mobile primary navigation.
        Hidden on desktop by CSS and hidden entirely on focused coding routes
        so it does not interfere with arena/practice workspace controls.
      */}
      {!hideMobileBottomNav && (
        <nav className="app-mobile-bottom-nav" aria-label="Mobile primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `app-mobile-bottom-nav-link ${isActive ? "active" : ""}`
                }
                end={item.to === "/dashboard"}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}
    </>
  );
};

export default Header;

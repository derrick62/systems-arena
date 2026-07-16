/**
 * AdminLayout.jsx - Admin Panel Layout
 * ------------------------------------
 * Provides the sidebar + content layout for all admin pages.
 * Includes a fixed topbar and responsive sidebar.
 * On small screens, sidebar collapses to icons or hides behind hamburger.
 */

import React, { useCallback, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
    Activity,
    ArchiveRestore,
    BarChart3,
    BookOpen,
    BookOpenCheck,
    ChevronDown,
    Cpu,
    FileCode2,
    Flag,
    Layers,
    LayoutDashboard,
    LogOut,
    Menu,
    Megaphone,
    MonitorPlay,
    PanelLeftClose,
    PanelLeftOpen,
    ScrollText,
    Settings,
    Trash2,
    UserCircle,
    Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AdminStepUpPrompt from './AdminStepUpPrompt';
import AdminNotificationInbox from './AdminNotificationInbox';
import ThemeControl from '../ThemeControl/ThemeControl';
import {
    canAccessAdmin,
    canViewAnalytics,
    canViewOperations,
    hasAdminPermission,
    hasAnyAdminPermission,
} from '../../utils/adminPermissions';
import './AdminLayout.css';

const AdminLayout = () => {
    const { user, isAuthenticated, loading, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Sidebar state for mobile
    const [sidebarOpen, setSidebarOpen] = useState(false);
    // Sidebar collapsed state for tablet (icon-only)
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [accountMenuOpen, setAccountMenuOpen] = useState(false);
    const [accountNotice, setAccountNotice] = useState("");
    const accountMenuRef = useRef(null);

    // Redirect if not authenticated or not admin
    React.useEffect(() => {
        if (loading) return;

        if (!isAuthenticated) {
            navigate('/login', { replace: true });
            return;
        }

        if (!canAccessAdmin(user)) {
            navigate('/dashboard', { replace: true });
        }
    }, [loading, isAuthenticated, user, navigate]);

    React.useEffect(() => {
        if (!accountMenuOpen) return undefined;

        const handlePointerDown = (event) => {
            if (accountMenuRef.current?.contains(event.target)) return;
            setAccountMenuOpen(false);
        };

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setAccountMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('touchstart', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('touchstart', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [accountMenuOpen]);

    React.useEffect(() => {
        const notice = sessionStorage.getItem('accountNotice');
        if (!notice) return;
        setAccountNotice(notice);
        sessionStorage.removeItem('accountNotice');
    }, [user?.admin_role, user?.auth_version]);

    // Close sidebar when navigating on mobile
    const handleNavClick = useCallback(() => {
        setAccountMenuOpen(false);
        if (window.innerWidth < 768) {
            setSidebarOpen(false);
        }
    }, []);

    // Handle logout
    const handleLogout = useCallback((e) => {
        if (e) e.preventDefault();
        setAccountMenuOpen(false);
        logout();
    }, [logout]);

    const handleAccountNavigate = useCallback((path) => {
        setAccountMenuOpen(false);
        navigate(path);
    }, [navigate]);

    // Show loading spinner while checking auth
    if (loading) {
        return (
            <div className="admin-loading">
                <div className="admin-loading-spinner" />
                <p>Checking permissions...</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return (
            <div className="admin-loading">
                <p>Redirecting to login...</p>
            </div>
        );
    }

    if (!canAccessAdmin(user)) {
        return (
            <div className="admin-loading">
                <p>Access denied. Redirecting...</p>
            </div>
        );
    }

    // Admin navigation is workflow-based. The dashboard stays lightweight,
    // while these pages own the detailed operational surfaces.
    const navGroups = [
        {
            label: 'Overview',
            items: [
                {
                    to: '/admin',
                    icon: LayoutDashboard,
                    label: 'Dashboard',
                    end: true,
                    anyPermissions: [
                        'manage_roles',
                        'manage_users',
                        'manage_content',
                        'manage_settings',
                        'view_audit',
                    ],
                },
            ],
        },
        {
            label: 'Curriculum',
            items: [
                { to: '/admin/levels', icon: Layers, label: 'Levels', permission: 'manage_content' },
                { to: '/admin/concepts', icon: BookOpen, label: 'Concepts', permission: 'manage_content' },
                { to: '/admin/problems', icon: FileCode2, label: 'Problems', permission: 'manage_content' },
                { to: '/admin/content-reports', icon: Flag, label: 'Reports', permission: 'manage_content' },
                { to: '/admin/problems/archived', icon: ArchiveRestore, label: 'Archived', permission: 'manage_content' },
            ],
        },
        {
            label: 'Operations',
            items: [
                { to: '/admin/users', icon: Users, label: 'Users', permission: 'manage_users' },
                { to: '/admin/deletion-requests', icon: Trash2, label: 'Deletion Requests', permission: 'manage_users' },
                { to: '/admin/sessions', icon: Activity, label: 'Sessions', permission: 'manage_users' },
                {
                    to: '/admin/analytics',
                    icon: BarChart3,
                    label: 'Analytics',
                    canAccess: () => canViewAnalytics(user),
                },
            ],
        },
        {
            label: 'System',
            items: [
                {
                    to: '/admin/operations',
                    icon: Cpu,
                    label: 'Operations',
                    canAccess: () => canViewOperations(user),
                },
                {
                    to: '/admin/notifications',
                    icon: Megaphone,
                    label: 'Notifications',
                    permission: 'manage_settings',
                },
                { to: '/admin/audit-logs', icon: ScrollText, label: 'Audit Logs', permission: 'view_audit' },
                { to: '/admin/settings', icon: Settings, label: 'Settings', permission: 'manage_settings' },
            ],
        },
    ];

    const canAccessNavItem = (item) => {
        if (item.canAccess) return item.canAccess();
        if (item.permission) return hasAdminPermission(user, item.permission);
        if (item.anyPermissions) return hasAnyAdminPermission(user, item.anyPermissions);
        return true;
    };

    const visibleNavGroups = navGroups
        .map((group) => ({
            ...group,
            items: group.items.filter(canAccessNavItem),
        }))
        .filter((group) => group.items.length > 0);

    const flatNavItems = visibleNavGroups.flatMap((group) => group.items);
    const currentSection =
        flatNavItems
            .filter((item) =>
                item.end
                    ? location.pathname === item.to
                    : location.pathname.startsWith(item.to)
            )
            .sort((a, b) => b.to.length - a.to.length)[0]?.label || 'Dashboard';

    return (
        <div className={`admin-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            {/* Mobile overlay */}
            {sidebarOpen && (
                <div
                    className="admin-sidebar-overlay"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Fixed Topbar */}
            <header className="admin-topbar">
                <div className="admin-topbar-left">
                    {/* Hamburger for mobile */}
                    <button
                        className="admin-hamburger"
                        onClick={() => setSidebarOpen(!sidebarOpen)}
                        aria-label="Toggle menu"
                    >
                        <Menu size={16} aria-hidden="true" />
                        <span>Menu</span>
                    </button>
                    {/* Collapse toggle for desktop */}
                    <button
                        className="admin-collapse-btn"
                        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                        aria-label="Toggle sidebar"
                        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    >
                        {sidebarCollapsed ? (
                            <PanelLeftOpen size={16} aria-hidden="true" />
                        ) : (
                            <PanelLeftClose size={16} aria-hidden="true" />
                        )}
                        <span>{sidebarCollapsed ? 'Expand' : 'Collapse'}</span>
                    </button>
                    <div className="admin-topbar-context">
                        <span>Admin Console</span>
                        <h1 className="admin-topbar-title">{currentSection}</h1>
                    </div>
                </div>
                <div className="admin-topbar-right">
                    <ThemeControl compact />
                    <AdminNotificationInbox />
                    <div className="admin-account-menu-wrap" ref={accountMenuRef}>
                        <button
                            className="admin-account-trigger"
                            onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                            aria-expanded={accountMenuOpen}
                            aria-haspopup="menu"
                        >
                            <span className="admin-user-avatar">
                                {String(user?.username || 'A').slice(0, 1).toUpperCase()}
                            </span>
                            <span className="admin-user-info">{user?.username || 'Admin'}</span>
                            <ChevronDown size={14} className="admin-account-chevron" aria-hidden="true" />
                        </button>

                        {accountMenuOpen && (
                            <div className="admin-account-menu" role="menu">
                                <span className="admin-account-section-label">Account</span>
                                <button onClick={() => handleAccountNavigate('/admin/profile')}>
                                    <UserCircle size={15} aria-hidden="true" />
                                    Admin Profile
                                </button>
                                <span className="admin-account-section-label">Mode</span>
                                <button onClick={() => handleAccountNavigate('/dashboard')}>
                                    <MonitorPlay size={15} aria-hidden="true" />
                                    Player View
                                </button>
                                <button onClick={() => handleAccountNavigate('/game-rules')}>
                                    <BookOpenCheck size={15} aria-hidden="true" />
                                    Game Rules
                                </button>
                                <button onClick={() => handleAccountNavigate('/admin/guide')}>
                                    <BookOpenCheck size={15} aria-hidden="true" />
                                    Admin Guide
                                </button>
                                <span className="admin-account-section-label">Session</span>
                                <button className="danger" onClick={handleLogout}>
                                    <LogOut size={15} aria-hidden="true" />
                                    Logout
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Fixed Sidebar */}
            <aside className={`admin-sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
                {/*
                 * Mobile drawer context.
                 * This does not change admin routing or permission logic; it only
                 * makes the existing sidebar feel intentional when opened on phones.
                 */}
                <div className="admin-sidebar-mobile-header">
                    <div>
                        <span>Admin Console</span>
                        <strong>{currentSection}</strong>
                    </div>
                    <button
                        type="button"
                        className="admin-sidebar-mobile-close"
                        onClick={() => setSidebarOpen(false)}
                        aria-label="Close admin menu"
                    >
                        ×
                    </button>
                </div>

                <nav className="admin-nav">
                    {visibleNavGroups.map((group) => (
                        <div key={group.label} className="admin-nav-group">
                            <span className="admin-nav-group-label">{group.label}</span>
                            {group.items.map((item) => (
                                (() => {
                                    const Icon = item.icon;
                                    return (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.end}
                                    className={({ isActive }) => {
                                        const archiveSectionActive =
                                            item.to === '/admin/problems' &&
                                            location.pathname.startsWith('/admin/problems/archived');
                                        return `admin-nav-link ${
                                            isActive && !archiveSectionActive ? 'active' : ''
                                        }`;
                                    }}
                                    onClick={handleNavClick}
                                    title={sidebarCollapsed ? item.label : undefined}
                                >
                                    <span className="nav-icon">
                                        <Icon size={16} strokeWidth={2.1} aria-hidden="true" />
                                    </span>
                                    <span className="nav-label">{item.label}</span>
                                </NavLink>
                                    );
                                })()
                            ))}
                        </div>
                    ))}
                </nav>

                {/* Logout at bottom */}
                <div className="admin-sidebar-footer">
                    <a
                        href="/login"
                        className="admin-nav-link logout-link"
                        onClick={handleLogout}
                        title={sidebarCollapsed ? 'Logout' : undefined}
                    >
                        <span className="nav-icon">
                            <LogOut size={16} strokeWidth={2.1} aria-hidden="true" />
                        </span>
                        <span className="nav-label">Logout</span>
                    </a>
                </div>
            </aside>

            {/* Main Content */}
            <main className="admin-content">
                {accountNotice && (
                    <div className="admin-account-notice">
                        <span>{accountNotice}</span>
                        <button
                            type="button"
                            onClick={() => setAccountNotice("")}
                            aria-label="Dismiss account notice"
                        >
                            ×
                        </button>
                    </div>
                )}
                <Outlet />
            </main>
            <AdminStepUpPrompt />
        </div>
    );
};

export default AdminLayout;

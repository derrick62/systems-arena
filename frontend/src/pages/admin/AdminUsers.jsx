/**
 * AdminUsers.jsx - User Management Page
 * --------------------------------------
 * List all users with stats, search, and actions.
 */

import React, { useCallback, useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Search, UserCircle } from 'lucide-react';
import api from '../../services/api';
import LoadingSkeleton from '../../components/LoadingSkeleton/LoadingSkeleton';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import AdminAccessDenied from '../../components/admin/AdminAccessDenied';
import AdminPagination from '../../components/admin/AdminPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAdminPermission } from '../../utils/adminPermissions';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import './AdminUsers.css';

const PAGE_SIZE = 15;

const AdminUsers = () => {
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();
    const canManageUsers = hasAdminPermission(currentUser, 'manage_users');
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sortMode, setSortMode] = useState('newest');
    const [lastUpdated, setLastUpdated] = useState(null);
    const [page, setPage] = useState(0);
    const [meta, setMeta] = useState({ limit: PAGE_SIZE, offset: 0, count: 0, hasMore: false });
    const debouncedSearch = useDebouncedValue(search, 300);

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                limit: String(PAGE_SIZE),
                offset: String(page * PAGE_SIZE),
                sort: sortMode,
            });
            if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
            if (roleFilter !== 'all') params.set('role', roleFilter);
            if (statusFilter !== 'all') params.set('status', statusFilter);

            const response = await api.get(`/api/admin/users?${params.toString()}`);
            setUsers(response.data.data || []);
            setMeta(response.data.meta || { limit: PAGE_SIZE, offset: page * PAGE_SIZE, count: 0, hasMore: false });
            setLastUpdated(new Date());
        } catch (err) {
            setError('Failed to load users.');
        } finally {
            setLoading(false);
            setHasLoaded(true);
        }
    }, [debouncedSearch, page, roleFilter, sortMode, statusFilter]);

    useEffect(() => {
        setPage(0);
    }, [debouncedSearch, roleFilter, sortMode, statusFilter]);

    useEffect(() => {
        if (canManageUsers) fetchUsers();
    }, [canManageUsers, fetchUsers]);

    const getWinRate = (user) => {
        const matches = Number(user.total_matches || 0);
        if (!matches) return 0;
        return Math.round((Number(user.wins || 0) / matches) * 100);
    };

    const getUserSignals = (user) => {
        const signals = [];
        const createdAt = new Date(user.created_at).getTime();
        const daysOld = Math.floor((Date.now() - createdAt) / 86400000);

        if (user.disabled_at) signals.push('Disabled');
        if (daysOld <= 7) signals.push('New');
        if (Number(user.total_matches || 0) === 0) signals.push('Inactive');
        if (Number(user.total_matches || 0) >= 20) signals.push('Experienced');

        return signals;
    };

    const summary = useMemo(() => ({
        total: users.length,
        active: users.filter((user) => !user.disabled_at).length,
        disabled: users.filter((user) => user.disabled_at).length,
        admins: users.filter((user) => user.is_admin).length,
    }), [users]);

    const getRoleLabel = (user) => {
        if (user.admin_role && user.admin_role !== 'user') {
            return user.admin_role
                .split('_')
                .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
                .join(' ');
        }
        return user.is_admin ? 'Admin' : 'User';
    };

    if (!canManageUsers) {
        return (
            <AdminAccessDenied message="Your role does not include user management access." />
        );
    }

    if (loading && !hasLoaded) {
        return (
            <div className="admin-users admin-page-loading">
                <h1>Users</h1>
                <LoadingSkeleton variant="page" rows={4} />
            </div>
        );
    }

    return (
        <div className="admin-users">
            <div className="page-header">
                <div>
                    <span className="admin-kicker">Accounts</span>
                    <h1>Users</h1>
                    <p>Search accounts, inspect play history, and manage access.</p>
                </div>
                <div className="users-header-actions admin-page-actions">
                    <span className="admin-meta-text">
                        {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Not refreshed yet'}
                    </span>
                    <button className="admin-refresh-btn" onClick={fetchUsers}>
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                </div>
            </div>

            <div className="users-summary-grid admin-summary-grid">
                <div className="users-summary-card admin-summary-card">
                    <span>Shown Users</span>
                    <strong>{summary.total}</strong>
                </div>
                <div className="users-summary-card admin-summary-card">
                    <span>Active Shown</span>
                    <strong>{summary.active}</strong>
                </div>
                <div className="users-summary-card disabled admin-summary-card">
                    <span>Disabled Shown</span>
                    <strong>{summary.disabled}</strong>
                </div>
                <div className="users-summary-card admin-summary-card">
                    <span>Admins Shown</span>
                    <strong>{summary.admins}</strong>
                </div>
            </div>

            <div className="users-controls admin-filter-toolbar">
                <label className="admin-search-wrap">
                    <Search size={15} />
                    <input
                        type="search"
                        placeholder="Search username or email"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="admin-search-input"
                    />
                </label>
                <select
                    className="admin-select"
                    value={roleFilter}
                    onChange={(event) => setRoleFilter(event.target.value)}
                >
                    <option value="all">All roles</option>
                    <option value="owner">Owners</option>
                    <option value="admin">Admins</option>
                    <option value="content">Content managers</option>
                    <option value="support">Support</option>
                    <option value="viewer">Viewers</option>
                    <option value="user">Users</option>
                </select>
                <select
                    className="admin-select"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                </select>
                <select
                    className="admin-select"
                    value={sortMode}
                    onChange={(event) => setSortMode(event.target.value)}
                >
                    <option value="newest">Newest joined</option>
                    <option value="matches">Most matches</option>
                    <option value="wins">Most wins</option>
                    <option value="win-rate">Best win rate</option>
                </select>
            </div>

            {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

            {users.length === 0 ? (
                <div className="admin-empty-state">
                    <strong>No users found</strong>
                    <span>Try a different username, email, role, status, or sort filter.</span>
                </div>
            ) : (
                <div className={`users-table-wrapper admin-table-shell ${loading ? 'is-updating' : ''}`}>
                    <table className="users-table admin-data-table">
                        <thead>
                            <tr>
                                <th>User</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th>Matches</th>
                                <th>Win Rate</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u) => {
                                const signals = getUserSignals(u);

                                return (
                                <tr key={u.user_id} className={u.disabled_at ? 'row-disabled' : ''}>
                                    <td className="user-cell">
                                        <strong>{u.username}</strong>
                                        <span>{u.email}</span>
                                        {signals.length > 0 && (
                                            <div className="user-signals">
                                                {signals.map((signal) => (
                                                    <small key={signal}>{signal}</small>
                                                ))}
                                            </div>
                                        )}
                                    </td>
                                    <td>
                                        <span className={`role-badge ${u.is_admin ? 'role-admin' : 'role-user'}`}>
                                            {getRoleLabel(u)}
                                        </span>
                                    </td>
                                    <td>
                                        <span className={`status-badge ${u.disabled_at ? 'status-disabled' : 'status-active'}`}>
                                            {u.disabled_at ? 'Disabled' : 'Active'}
                                        </span>
                                    </td>
                                    <td>{u.total_matches}</td>
                                    <td>
                                        <div className="win-rate-cell">
                                            <strong>{getWinRate(u)}%</strong>
                                            <span>
                                                <span className="stat-win">{u.wins}</span>
                                                {' / '}
                                                <span className="stat-loss">{u.losses}</span>
                                            </span>
                                        </div>
                                    </td>
                                    <td>
                                        <button
                                            className="admin-action-btn admin-action-btn-view"
                                            onClick={() => navigate(`/admin/users/${u.user_id}`)}
                                        >
                                            <UserCircle size={14} />
                                            View
                                        </button>
                                    </td>
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
            <AdminPagination
                label="Users"
                page={page}
                pageSize={PAGE_SIZE}
                count={users.length}
                hasMore={Boolean(meta.hasMore)}
                loading={loading}
                onPrevious={() => setPage((current) => Math.max(0, current - 1))}
                onNext={() => setPage((current) => current + 1)}
            />
        </div>
    );
};

export default AdminUsers;

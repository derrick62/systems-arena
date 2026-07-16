/**
 * AdminUserDetail.jsx - Single User Detail Page
 * ---------------------------------------------
 * View user stats, match history, and manage account.
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertTriangle, Award, Clock, NotebookPen, Target, Zap } from 'lucide-react';
import api from '../../services/api';
import { withAdminStepUp, adminStepUpConfig } from '../../services/adminStepUp';
import LoadingSkeleton from '../../components/LoadingSkeleton/LoadingSkeleton';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import ConfirmModal from '../../components/ConfirmModal';
import AdminAccessDenied from '../../components/admin/AdminAccessDenied';
import { useAuth } from '../../context/AuthContext';
import { hasAdminPermission } from '../../utils/adminPermissions';
import { getErrorMessage } from '../../utils/errorHandling';
import './AdminUserDetail.css';

const ROLE_OPTIONS = [
    {
        value: 'owner',
        label: 'Owner',
        description: 'Full authority, including assigning roles and protecting system ownership.',
        permissions: ['Roles', 'Users', 'Content', 'Settings', 'Audit'],
    },
    {
        value: 'admin',
        label: 'Admin',
        description: 'Operational admin access without owner-level role assignment.',
        permissions: ['Users', 'Content', 'Settings', 'Audit'],
    },
    {
        value: 'content_manager',
        label: 'Content Manager',
        description: 'Creates, imports, edits, and reviews curriculum content.',
        permissions: ['Content', 'Audit'],
    },
    {
        value: 'support',
        label: 'Support',
        description: 'Handles users and sessions without changing curriculum content.',
        permissions: ['Users', 'Sessions', 'Audit'],
    },
    {
        value: 'viewer',
        label: 'Viewer',
        description: 'Read-only access to admin information and audit context.',
        permissions: ['Audit'],
    },
    {
        value: 'user',
        label: 'User',
        description: 'Standard learner/player access with no admin permissions.',
        permissions: ['Learner'],
    },
];

const AdminUserDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user: currentUser } = useAuth();
    const canManageUsers = hasAdminPermission(currentUser, 'manage_users');
    const canManageRoles = hasAdminPermission(currentUser, 'manage_roles');
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionLoading, setActionLoading] = useState(false);
    const [confirmAction, setConfirmAction] = useState(null);
    const [lastUpdated, setLastUpdated] = useState(null);
    const [selectedRole, setSelectedRole] = useState('user');
    const [supportData, setSupportData] = useState(null);
    const [supportLoading, setSupportLoading] = useState(false);
    const [supportNote, setSupportNote] = useState('');
    const [supportStatus, setSupportStatus] = useState('open');

    useEffect(() => {
        if (canManageUsers) fetchUser();
    }, [id, canManageUsers]);

    const fetchUser = async () => {
        setLoading(true);
        try {
            const [response, supportResponse] = await Promise.all([
                api.get(`/api/admin/users/${id}`),
                api.get(`/api/admin/learner-support/users/${id}`).catch(() => null),
            ]);
            setUser(response.data.data);
            if (supportResponse?.data?.data) {
                setSupportData(supportResponse.data.data);
                setSupportStatus(supportResponse.data.data.supportStatus || 'open');
            }
            setSelectedRole(getRoleValue(response.data.data));
            setLastUpdated(new Date());
        } catch (err) {
            setError('Failed to load user.');
        } finally {
            setLoading(false);
        }
    };

    const refreshSupportData = async () => {
        setSupportLoading(true);
        try {
            const response = await api.get(`/api/admin/learner-support/users/${id}`);
            setSupportData(response.data.data);
            setSupportStatus(response.data.data.supportStatus || 'open');
        } catch (err) {
            setError('Failed to load learner support details.');
        } finally {
            setSupportLoading(false);
        }
    };

    const handleSupportNoteSave = async () => {
        setSupportLoading(true);
        try {
            await api.post(`/api/admin/learner-support/users/${id}/notes`, {
                status: supportStatus,
                note: supportNote,
            });
            setSupportNote('');
            await refreshSupportData();
        } catch (err) {
            setError(getErrorMessage(err, 'Failed to save support note.'));
        } finally {
            setSupportLoading(false);
        }
    };

    const getRoleValue = (targetUser = user) => {
        if (targetUser?.admin_role) return targetUser.admin_role;
        return targetUser?.is_admin ? 'admin' : 'user';
    };

    const handleRoleSave = async () => {
        const next = ROLE_OPTIONS.find((role) => role.value === selectedRole);
        const current = ROLE_OPTIONS.find((role) => role.value === getRoleValue());
        if (!next || next.value === current?.value) return;

        setConfirmAction({
            type: 'role',
            role: next.value,
            title: 'Update User Role',
            message: `Change ${user.username}'s role from ${current?.label || 'User'} to ${next.label}?`,
            confirmLabel: `Assign ${next.label}`,
            variant: next.value === 'owner' || next.value === 'user' ? 'danger' : 'primary',
        });
    };

    const confirmRoleUpdate = async () => {
        setActionLoading(true);
        try {
            await withAdminStepUp(
                (token) => api.put(
                    `/api/admin/users/${id}/role`,
                    { role: confirmAction.role },
                    adminStepUpConfig(token),
                ),
                `Change ${user.username}'s administrative role.`,
            );
            setConfirmAction(null);
            fetchUser();
        } catch (err) {
            setError(getErrorMessage(err, 'Action failed.'));
        } finally {
            setActionLoading(false);
        }
    };

    const handleToggleDisable = async () => {
        setConfirmAction({
            type: 'disable',
            title: user.disabled_at ? 'Re-enable Account' : 'Disable Account',
            message: user.disabled_at
                ? `Re-enable account for ${user.username}?`
                : `Disable account for ${user.username}? They will not be able to log in.`,
            confirmLabel: user.disabled_at ? 'Re-enable Account' : 'Disable Account',
            variant: user.disabled_at ? 'primary' : 'danger',
        });
    };

    const confirmToggleDisable = async () => {
        setActionLoading(true);
        try {
            await withAdminStepUp(
                (token) => api.put(
                    `/api/admin/users/${id}/toggle-disable`,
                    {},
                    adminStepUpConfig(token),
                ),
                `${user.disabled_at ? 'Re-enable' : 'Disable'} account for ${user.username}.`,
            );
            setConfirmAction(null);
            fetchUser();
        } catch (err) {
            setError(getErrorMessage(err, 'Action failed.'));
        } finally {
            setActionLoading(false);
        }
    };

    const getWinRate = () => {
        const matches = Number(user.total_matches || 0);
        if (!matches) return 0;
        return Math.round((Number(user.wins || 0) / matches) * 100);
    };

    const getMatchSummary = () => {
        const history = user.matchHistory || [];
        return {
            wins: history.filter((match) => match.result === 'win').length,
            losses: history.filter((match) => match.result === 'loss').length,
            draws: history.filter((match) => match.result === 'draw').length,
        };
    };

    const getRoleLabel = () => {
        return ROLE_OPTIONS.find((role) => role.value === getRoleValue())?.label || 'User';
    };

    const formatRewardType = (type = '') =>
        String(type)
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (char) => char.toUpperCase());

    const formatDuration = (seconds = 0) => {
        const value = Number(seconds || 0);
        if (value < 60) return `${value}s`;
        if (value < 3600) return `${Math.round(value / 60)}m`;
        return `${(value / 3600).toFixed(1)}h`;
    };

    const formatDateTime = (value) => {
        if (!value) return 'Never';
        return new Date(value).toLocaleString();
    };

    if (!canManageUsers) {
        return (
            <AdminAccessDenied message="Your role does not include user detail access." />
        );
    }

    if (loading) {
        return (
            <div className="admin-user-detail">
                <LoadingSkeleton variant="card" lines={8} />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="admin-user-detail">
                <ErrorMessage message="User not found." />
            </div>
        );
    }

    const rewardLedger = user?.rewardLedger || {};
    const rewardTotals = rewardLedger.totals || {};
    const rewardBreakdown = rewardLedger.breakdown || [];
    const rewardEvents = rewardLedger.recentEvents || [];
    const supportRisks = supportData?.riskLabels || [];
    const recoveryQueue = supportData?.recoveryQueue || [];
    const supportNotes = supportData?.supportNotes || [];
    const activityTimeline = supportData?.activityTimeline || [];

    return (
        <div className="admin-user-detail">
            <button className="admin-nav-btn admin-back-btn" onClick={() => navigate('/admin/users')}>
                Back to Users
            </button>

            <div className="user-detail-header">
                <div>
                    <span className="admin-kicker">User Detail</span>
                    <h1>{user.username}</h1>
                    <p>{user.email}</p>
                </div>
                <div className="user-detail-side">
                    <div className="user-detail-badges">
                        <span className={`role-badge ${user.is_admin ? 'role-admin' : 'role-user'}`}>
                            {getRoleLabel()}
                        </span>
                        <span className={`status-badge ${user.disabled_at ? 'status-disabled' : 'status-active'}`}>
                            {user.disabled_at ? 'Disabled' : 'Active'}
                        </span>
                    </div>
                    <span className="user-joined">Joined {new Date(user.created_at).toLocaleDateString()}</span>
                    <span className="user-joined">
                        {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Not refreshed yet'}
                    </span>
                    <button className="admin-refresh-btn" onClick={fetchUser}>
                        Refresh
                    </button>
                </div>
            </div>

            <div className="user-profile-card">
                <div className="user-avatar-large">
                    {user.username?.slice(0, 2).toUpperCase()}
                </div>
                <div>
                    <span className="admin-kicker">Profile Snapshot</span>
                    <h2>{user.username}</h2>
                    <p>{user.email}</p>
                </div>
                <div className="profile-win-rate">
                    <span>Win Rate</span>
                    <strong>{getWinRate()}%</strong>
                </div>
            </div>

            {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

            {/* Stats Cards */}
            <div className="detail-stats-grid">
                <div className="detail-stat-card">
                    <span className="detail-stat-value">{user.total_matches}</span>
                    <span className="detail-stat-label">Matches</span>
                </div>
                <div className="detail-stat-card stat-win">
                    <span className="detail-stat-value">{user.wins}</span>
                    <span className="detail-stat-label">Wins</span>
                </div>
                <div className="detail-stat-card stat-loss">
                    <span className="detail-stat-value">{user.losses}</span>
                    <span className="detail-stat-label">Losses</span>
                </div>
                <div className="detail-stat-card">
                    <span className="detail-stat-value">{getWinRate()}%</span>
                    <span className="detail-stat-label">Win Rate</span>
                </div>
            </div>

            <section className="learner-support-panel">
                <div className="learner-support-heading">
                    <div>
                        <span className="admin-kicker">Learner Support</span>
                        <h3>Intervention signals and recovery plan</h3>
                    </div>
                    <div className="support-status-controls">
                        <select
                            value={supportStatus}
                            onChange={(event) => setSupportStatus(event.target.value)}
                            disabled={supportLoading}
                        >
                            <option value="open">Open</option>
                            <option value="watching">Watching</option>
                            <option value="resolved">Resolved</option>
                        </select>
                        <button className="admin-refresh-btn" onClick={refreshSupportData} disabled={supportLoading}>
                            Refresh
                        </button>
                    </div>
                </div>

                <div className="support-risk-strip">
                    {supportRisks.length === 0 ? (
                        <span className="support-risk-pill calm">No active risk labels</span>
                    ) : (
                        supportRisks.map((risk) => (
                            <span key={risk.key} className={`support-risk-pill ${risk.severity}`}>
                                <AlertTriangle size={14} />
                                <b>{risk.label}</b>
                                {risk.detail}
                            </span>
                        ))
                    )}
                </div>

                <div className="support-grid">
                    <div className="support-block">
                        <div className="support-block-title">
                            <Target size={15} />
                            Recovery target
                        </div>
                        {supportData?.recommendation ? (
                            <div className="support-recommendation">
                                <strong>{supportData.recommendation.label}</strong>
                                <span>{supportData.recommendation.reason}</span>
                                <small>{supportData.recommendation.route}</small>
                            </div>
                        ) : (
                            <p className="empty-text">No recovery recommendation available.</p>
                        )}
                        {recoveryQueue.length > 0 && (
                            <div className="support-recovery-list">
                                {recoveryQueue.map((item) => (
                                    <span key={item.problemId}>
                                        <b>{item.problemTitle}</b>
                                        {item.conceptName} · {item.status} · {item.attempts} attempt{item.attempts === 1 ? '' : 's'}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="support-block">
                        <div className="support-block-title">
                            <Clock size={15} />
                            Recent activity
                        </div>
                        {activityTimeline.length === 0 ? (
                            <p className="empty-text">No learner activity recorded yet.</p>
                        ) : (
                            <div className="support-timeline">
                                {activityTimeline.slice(0, 8).map((event) => (
                                    <div key={event.eventId} className="support-timeline-row">
                                        <strong>{formatRewardType(event.eventType)}</strong>
                                        <span>
                                            {event.context || event.entityType || 'Activity'}
                                            {event.durationSeconds ? ` · ${formatDuration(event.durationSeconds)}` : ''}
                                        </span>
                                        <small>{formatDateTime(event.createdAt)}</small>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="support-notes-panel">
                    <div className="support-block-title">
                        <NotebookPen size={15} />
                        Support notes
                    </div>
                    <textarea
                        value={supportNote}
                        onChange={(event) => setSupportNote(event.target.value)}
                        placeholder="Add context, outreach notes, or next action."
                        rows={3}
                        disabled={supportLoading}
                    />
                    <div className="support-note-actions">
                        <span>Latest status: <strong>{supportData?.supportStatus || 'open'}</strong></span>
                        <button
                            className="admin-account-btn primary"
                            onClick={handleSupportNoteSave}
                            disabled={supportLoading || (!supportNote.trim() && supportStatus === 'open')}
                        >
                            Save Support Update
                        </button>
                    </div>
                    {supportNotes.length === 0 ? (
                        <p className="empty-text">No support notes yet.</p>
                    ) : (
                        <div className="support-note-list">
                            {supportNotes.map((note) => (
                                <div key={note.noteId} className="support-note-row">
                                    <div>
                                        <strong>{note.status}</strong>
                                        <span>{note.note || 'Status updated without a note.'}</span>
                                    </div>
                                    <small>
                                        {note.adminUsername || 'Admin'} · {formatDateTime(note.createdAt)}
                                    </small>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            <section className="admin-reward-ledger">
                <div className="admin-reward-heading">
                    <div>
                        <span className="admin-kicker">Reward Ledger</span>
                        <h3>XP, points, and achievement evidence</h3>
                    </div>
                    <span className="admin-reward-total">
                        <Zap size={15} />
                        {Number(user.total_xp || 0)} total XP
                    </span>
                </div>

                <div className="admin-reward-summary-grid">
                    <div>
                        <span>XP awarded</span>
                        <strong>{rewardTotals.xpAwarded || 0}</strong>
                    </div>
                    <div>
                        <span>Points awarded</span>
                        <strong>{rewardTotals.pointsAwarded || 0}</strong>
                    </div>
                    <div>
                        <span>Reward events</span>
                        <strong>{rewardTotals.eventCount || 0}</strong>
                    </div>
                    <div>
                        <span>Achievements</span>
                        <strong>{rewardTotals.achievementCount || 0}</strong>
                    </div>
                </div>

                {rewardBreakdown.length > 0 && (
                    <div className="admin-reward-breakdown">
                        {rewardBreakdown.map((item) => (
                            <span key={item.eventType}>
                                <b>{formatRewardType(item.eventType)}</b>
                                {item.eventCount} event{item.eventCount === 1 ? '' : 's'} · {item.xpAwarded} XP
                            </span>
                        ))}
                    </div>
                )}

                <div className="admin-reward-events">
                    <div className="admin-reward-events-title">
                        <Award size={15} />
                        Recent reward events
                    </div>
                    {rewardEvents.length === 0 ? (
                        <p className="empty-text">No reward events recorded yet.</p>
                    ) : (
                        rewardEvents.map((event) => (
                            <div key={event.eventId} className="admin-reward-event-row">
                                <div>
                                    <strong>{formatRewardType(event.eventType)}</strong>
                                    <span>
                                        {event.metadata?.title || event.eventKey}
                                        {event.sourceType ? ` · ${event.sourceType} ${event.sourceId || ''}` : ''}
                                    </span>
                                </div>
                                <div className="admin-reward-event-values">
                                    <b>+{event.xpAmount || 0} XP</b>
                                    {event.pointsAmount > 0 && <small>+{event.pointsAmount} pts</small>}
                                    <small>{new Date(event.createdAt).toLocaleDateString()}</small>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </section>

            {/* Actions */}
            {canManageRoles && (
            <div className="role-management-panel">
                <div>
                    <span className="admin-kicker">Role Management</span>
                    <h3>Assign administrative privileges</h3>
                    <p>Only owners can change roles. Role changes are audited and affect what this account can access immediately.</p>
                </div>

                <div className="role-options-grid">
                    {ROLE_OPTIONS.map((role) => (
                        <label
                            key={role.value}
                            className={`role-option-card ${selectedRole === role.value ? 'selected' : ''}`}
                        >
                            <input
                                type="radio"
                                name="admin-role"
                                value={role.value}
                                checked={selectedRole === role.value}
                                onChange={(event) => setSelectedRole(event.target.value)}
                            />
                            <span className="role-option-main">
                                <strong>{role.label}</strong>
                                <small>{role.description}</small>
                            </span>
                            <span className="role-permission-list">
                                {role.permissions.map((permission) => (
                                    <b key={permission}>{permission}</b>
                                ))}
                            </span>
                        </label>
                    ))}
                </div>

                <div className="role-save-row">
                    <span>Current role: <strong>{getRoleLabel()}</strong></span>
                    <button
                        className="admin-account-btn primary"
                        onClick={handleRoleSave}
                        disabled={actionLoading || selectedRole === getRoleValue()}
                    >
                        Save Role
                    </button>
                </div>
            </div>
            )}

            <div className="user-actions danger-zone">
                <div>
                    <span className="admin-kicker">Danger Zone</span>
                    <p>Disabling prevents this user from logging in until re-enabled.</p>
                </div>
                <button
                    className={`admin-account-btn ${user.disabled_at ? 'primary' : 'danger'}`}
                    onClick={handleToggleDisable}
                    disabled={actionLoading}
                >
                    {user.disabled_at ? 'Enable Account' : 'Disable Account'}
                </button>
            </div>

            {/* Match History */}
            <h3 className="section-title">Match History ({user.matchHistory?.length || 0})</h3>
            {user.matchHistory?.length > 0 && (
                <div className="match-summary-strip">
                    <span>{getMatchSummary().wins} wins</span>
                    <span>{getMatchSummary().losses} losses</span>
                    <span>{getMatchSummary().draws} draws</span>
                </div>
            )}
            {user.matchHistory?.length === 0 ? (
                <p className="empty-text">No matches played.</p>
            ) : (
                <div className="match-list">
                    {user.matchHistory.map((match) => (
                        <div key={match.session_id} className="match-row">
                            <div>
                                <span className="match-opponent">
                                    vs {match.player1_name === user.username ? match.player2_name : match.player1_name}
                                </span>
                                <span className="match-date">
                                    {new Date(match.created_at).toLocaleDateString()}
                                </span>
                            </div>
                            <span className={`result-badge badge-${match.result}`}>
                                {match.result}
                            </span>
                        </div>
                    ))}
                </div>
            )}
            <ConfirmModal
                open={Boolean(confirmAction)}
                title={confirmAction?.title || ''}
                message={confirmAction?.message || ''}
                confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
                variant={confirmAction?.variant || 'primary'}
                loading={actionLoading}
                onConfirm={
                    confirmAction?.type === 'role'
                        ? confirmRoleUpdate
                        : confirmToggleDisable
                }
                onCancel={() => setConfirmAction(null)}
            />
        </div>
    );
};

export default AdminUserDetail;

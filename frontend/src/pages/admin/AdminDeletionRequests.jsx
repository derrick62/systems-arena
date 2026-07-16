import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldAlert, Trash2, UserCircle, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import AdminAccessDenied from '../../components/admin/AdminAccessDenied';
import AdminPagination from '../../components/admin/AdminPagination';
import ConfirmModal from '../../components/ConfirmModal';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import LoadingSkeleton from '../../components/LoadingSkeleton/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { adminStepUpConfig, withAdminStepUp } from '../../services/adminStepUp';
import { getErrorMessage } from '../../utils/errorHandling';
import { hasAdminPermission } from '../../utils/adminPermissions';
import './AdminUsers.css';

const PAGE_SIZE = 15;

const AdminDeletionRequests = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const canManageUsers = hasAdminPermission(user, 'manage_users');
    const [requests, setRequests] = useState([]);
    const [status, setStatus] = useState('requested');
    const [page, setPage] = useState(0);
    const [meta, setMeta] = useState({ limit: PAGE_SIZE, offset: 0, count: 0, hasMore: false });
    const [loading, setLoading] = useState(true);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [error, setError] = useState('');
    const [lastUpdated, setLastUpdated] = useState(null);
    const [actingId, setActingId] = useState(null);
    const [reviewAction, setReviewAction] = useState(null);
    const [reviewNote, setReviewNote] = useState('');

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                limit: String(PAGE_SIZE),
                offset: String(page * PAGE_SIZE),
                status,
            });
            const response = await api.get(`/api/admin/users/deletion-requests?${params.toString()}`);
            setRequests(response.data.data || []);
            setMeta(response.data.meta || { limit: PAGE_SIZE, offset: page * PAGE_SIZE, count: 0, hasMore: false });
            setLastUpdated(new Date());
        } catch (err) {
            setError('Failed to load deletion requests.');
        } finally {
            setLoading(false);
            setHasLoaded(true);
        }
    }, [page, status]);

    useEffect(() => {
        setPage(0);
    }, [status]);

    useEffect(() => {
        if (canManageUsers) fetchRequests();
    }, [canManageUsers, fetchRequests]);

    const openReviewModal = (request, action) => {
        setReviewAction({ request, action });
        setReviewNote('');
        setError('');
    };

    const closeReviewModal = () => {
        if (actingId) return;
        setReviewAction(null);
        setReviewNote('');
    };

    const confirmReviewRequest = async () => {
        if (!reviewAction) return;
        const { request, action } = reviewAction;
        const isAnonymize = action === 'anonymize';

        setActingId(request.user_id);
        setError('');
        try {
            await withAdminStepUp(
                (token) => api.post(
                    `/api/admin/users/${request.user_id}/deletion-request/${action}`,
                    { note: reviewNote },
                    adminStepUpConfig(token),
                ),
                isAnonymize
                    ? 'Approving account deletion permanently anonymizes identifying fields and submitted code.'
                    : 'Rejecting a deletion request restores account access.',
            );
            setReviewAction(null);
            setReviewNote('');
            await fetchRequests();
        } catch (err) {
            setError(getErrorMessage(err, 'Failed to review deletion request.'));
        } finally {
            setActingId(null);
        }
    };

    if (!canManageUsers) {
        return <AdminAccessDenied message="Your role does not include account lifecycle access." />;
    }

    if (loading && !hasLoaded) {
        return (
            <div className="admin-users admin-page-loading">
                <h1>Deletion Requests</h1>
                <LoadingSkeleton variant="page" rows={4} />
            </div>
        );
    }

    return (
        <div className="admin-users">
            <div className="page-header">
                <div>
                    <span className="admin-kicker">Account Lifecycle</span>
                    <h1>Deletion Requests</h1>
                    <p>Review deletion requests, restore accounts, or anonymize identity data while preserving match history.</p>
                </div>
                <div className="users-header-actions admin-page-actions">
                    <span className="admin-meta-text">
                        {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Not refreshed yet'}
                    </span>
                    <button className="admin-refresh-btn" onClick={fetchRequests} disabled={loading}>
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                </div>
            </div>

            <div className="users-controls admin-filter-toolbar">
                <select className="admin-select" value={status} onChange={(event) => setStatus(event.target.value)}>
                    <option value="requested">Awaiting review</option>
                    <option value="anonymized">Anonymized</option>
                    <option value="rejected">Rejected/restored</option>
                    <option value="all">All deletion requests</option>
                </select>
            </div>

            {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

            {requests.length === 0 ? (
                <div className="admin-empty-state">
                    <strong>No deletion requests found</strong>
                    <span>There are no account deletion requests matching this filter.</span>
                </div>
            ) : (
                <div className={`users-table-wrapper admin-table-shell ${loading ? 'is-updating' : ''}`}>
                    <table className="users-table admin-data-table">
                        <thead>
                            <tr>
                                <th>User</th>
                                <th>Status</th>
                                <th>Requested</th>
                                <th>Reason</th>
                                <th>Matches</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {requests.map((request) => {
                                const isPending = request.deletion_status === 'requested';
                                return (
                                    <tr key={request.user_id} className={request.disabled_at ? 'row-disabled' : ''}>
                                        <td className="user-cell">
                                            <strong>{request.username}</strong>
                                            <span>{request.email}</span>
                                        </td>
                                        <td>
                                            <span className={`status-badge ${isPending ? 'status-disabled' : 'status-active'}`}>
                                                {request.deletion_status || 'requested'}
                                            </span>
                                        </td>
                                        <td>{request.deletion_requested_at ? new Date(request.deletion_requested_at).toLocaleString() : 'Unknown'}</td>
                                        <td>{request.deletion_request_reason || 'No reason provided'}</td>
                                        <td>{request.total_matches || 0}</td>
                                        <td>
                                            <div className="admin-row-actions">
                                                <button
                                                    className="admin-action-btn admin-action-btn-view"
                                                    onClick={() => navigate(`/admin/users/${request.user_id}`)}
                                                >
                                                    <UserCircle size={14} />
                                                    View
                                                </button>
                                                {isPending && (
                                                    <>
                                                        <button
                                                            className="admin-action-btn"
                                                            onClick={() => openReviewModal(request, 'reject')}
                                                            disabled={actingId === request.user_id}
                                                        >
                                                            <XCircle size={14} />
                                                            Reject
                                                        </button>
                                                        <button
                                                            className="admin-action-btn admin-action-btn-danger"
                                                            onClick={() => openReviewModal(request, 'anonymize')}
                                                            disabled={actingId === request.user_id}
                                                        >
                                                            <Trash2 size={14} />
                                                            Anonymize
                                                        </button>
                                                    </>
                                                )}
                                                {!isPending && request.deletion_status === 'anonymized' && <CheckCircle2 size={16} aria-label="Completed" />}
                                                {!isPending && request.deletion_status === 'rejected' && <ShieldAlert size={16} aria-label="Closed" />}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <AdminPagination
                label="Deletion requests"
                page={page}
                pageSize={PAGE_SIZE}
                count={requests.length}
                hasMore={Boolean(meta.hasMore)}
                loading={loading}
                onPrevious={() => setPage((current) => Math.max(0, current - 1))}
                onNext={() => setPage((current) => current + 1)}
            />

            <ConfirmModal
                open={Boolean(reviewAction)}
                title={reviewAction?.action === 'anonymize' ? 'Approve Deletion Request' : 'Reject Deletion Request'}
                message={
                    reviewAction?.action === 'anonymize'
                        ? 'This permanently anonymizes identifying fields and submitted code while preserving non-identifying match integrity.'
                        : 'This closes the deletion request and restores account access.'
                }
                details={[
                    { label: 'User', value: reviewAction?.request?.username || 'Unknown' },
                    { label: 'Matches', value: reviewAction?.request?.total_matches || 0 },
                ]}
                confirmLabel={reviewAction?.action === 'anonymize' ? 'Approve and Anonymize' : 'Reject and Restore'}
                cancelLabel="Cancel"
                variant={reviewAction?.action === 'anonymize' ? 'danger' : 'primary'}
                loading={Boolean(actingId)}
                onConfirm={confirmReviewRequest}
                onCancel={closeReviewModal}
            >
                <label className="confirm-modal-field">
                    <span>Internal review note</span>
                    <textarea
                        value={reviewNote}
                        onChange={(event) => setReviewNote(event.target.value)}
                        rows={3}
                        maxLength={255}
                        disabled={Boolean(actingId)}
                        placeholder="Add review context for the audit trail."
                    />
                    <small>{reviewNote.length}/255 characters</small>
                </label>
            </ConfirmModal>
        </div>
    );
};

export default AdminDeletionRequests;

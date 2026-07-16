import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Edit3, Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { withAdminStepUp, adminStepUpConfig } from '../../services/adminStepUp';
import LoadingSkeleton from '../../components/LoadingSkeleton/LoadingSkeleton';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import ConfirmModal from '../../components/ConfirmModal';
import AdminAccessDenied from '../../components/admin/AdminAccessDenied';
import { useAuth } from '../../context/AuthContext';
import { hasAdminPermission } from '../../utils/adminPermissions';
import { getErrorMessage } from '../../utils/errorHandling';
import './AdminLevels.css';

const AdminLevels = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const canManageContent = hasAdminPermission(user, 'manage_content');
    const canDeleteContent = hasAdminPermission(user, 'delete_content');
    const [levels, setLevels] = useState([]);
    const [concepts, setConcepts] = useState([]);
    const [problems, setProblems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);

    useEffect(() => {
        if (canManageContent) fetchLevels();
    }, [canManageContent]);

    const fetchLevels = async () => {
        setLoading(true);
        try {
            const [levelRes, conceptRes, problemRes] = await Promise.all([
                api.getDeduped('/api/admin/levels'),
                api.getDeduped('/api/admin/concepts'),
                api.get('/api/admin/problems'),
            ]);
            setLevels(levelRes.data.data);
            setConcepts(conceptRes.data.data);
            setProblems(problemRes.data.data);
        } catch (err) {
            setError('Failed to load levels.');
        } finally {
            setLoading(false);
        }
    };

    const getLevelMetrics = (levelId) => {
        const levelConcepts = concepts.filter((concept) => concept.level_id === levelId);
        const levelProblems = problems.filter((problem) =>
            levelConcepts.some((concept) => concept.concept_id === problem.concept_id),
        );
        const readyProblems = levelProblems.filter(
            (problem) =>
                Number(problem.test_case_count || 0) > 0 &&
                Number(problem.secret_test_count || 0) > 0 &&
                String(problem.tag_names || '').trim(),
        );
        const readyConcepts = levelConcepts.filter((concept) => {
            const conceptProblems = levelProblems.filter(
                (problem) => problem.concept_id === concept.concept_id,
            );
            return (
                conceptProblems.length > 0 &&
                conceptProblems.every(
                    (problem) =>
                        Number(problem.test_case_count || 0) > 0 &&
                        Number(problem.secret_test_count || 0) > 0 &&
                        String(problem.tag_names || '').trim(),
                )
            );
        });

        return {
            concepts: levelConcepts.length,
            readyConcepts: readyConcepts.length,
            problems: levelProblems.length,
            readyProblems: readyProblems.length,
        };
    };

    const totals = levels.reduce(
        (stats, level) => {
            const metrics = getLevelMetrics(level.level_id);
            stats.concepts += metrics.concepts;
            stats.readyConcepts += metrics.readyConcepts;
            stats.problems += metrics.problems;
            stats.readyProblems += metrics.readyProblems;
            return stats;
        },
        { concepts: 0, readyConcepts: 0, problems: 0, readyProblems: 0 },
    );

    const handleDelete = async (id, name) => {
        if (!canDeleteContent) return;
        setDeleteTarget({ id, name });
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await withAdminStepUp(
                (token) => api.delete(
                    `/api/admin/levels/${deleteTarget.id}`,
                    adminStepUpConfig(token),
                ),
                `Delete curriculum level "${deleteTarget.name}".`,
            );
            setDeleteTarget(null);
            fetchLevels();
        } catch (err) {
            setError(getErrorMessage(err, 'Failed to delete level.'));
        }
    };

    if (!canManageContent) {
        return (
            <AdminAccessDenied message="Your role does not include curriculum level access." />
        );
    }

    if (loading) return <div className="admin-levels"><h1>Curriculum Levels</h1><LoadingSkeleton variant="card" lines={4} /></div>;

    return (
        <div className="admin-levels">
            <div className="page-header">
                <div>
                    <span className="admin-kicker">Learning Path</span>
                    <h1>Curriculum Levels</h1>
                    <p>Ordered map of the course structure and topic readiness.</p>
                </div>
                <button className="btn btn-primary" onClick={() => navigate('/admin/levels/new')}>
                    <Plus size={16} />
                    Add Level
                </button>
            </div>

            {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

            <div className="level-summary-grid">
                <div className="level-summary-card admin-summary-card">
                    <span>Levels</span>
                    <strong>{levels.length}</strong>
                </div>
                <div className="level-summary-card admin-summary-card">
                    <span>Concepts Ready</span>
                    <strong>{totals.readyConcepts}/{totals.concepts}</strong>
                </div>
                <div className="level-summary-card admin-summary-card">
                    <span>Problems Ready</span>
                    <strong>{totals.readyProblems}/{totals.problems}</strong>
                </div>
            </div>

            <div className="levels-map">
                {levels.length === 0 ? <p className="empty-text">No levels yet.</p> : levels.map((level) => (
                    <div key={level.level_id} className="level-card">
                        <div className="level-number">
                            <span>Level</span>
                            <strong>{level.order_num}</strong>
                        </div>
                        <div className="level-main">
                            <div className="level-title-row">
                                <h4>{level.name}</h4>
                                {(() => {
                                    const metrics = getLevelMetrics(level.level_id);
                                    const isReady = metrics.concepts > 0 && metrics.readyConcepts === metrics.concepts;
                                    return (
                                        <span className={`level-readiness ${isReady ? 'ready' : 'needs-work'}`}>
                                            {isReady ? 'Ready' : 'Needs work'}
                                        </span>
                                    );
                                })()}
                            </div>
                            <p>{level.description || 'No description'}</p>
                            {(() => {
                                const metrics = getLevelMetrics(level.level_id);
                                return (
                                    <div className="level-metrics">
                                        <span>{metrics.concepts} concept(s)</span>
                                        <span>{metrics.readyConcepts}/{metrics.concepts} concepts ready</span>
                                        <span>{metrics.readyProblems}/{metrics.problems} problems ready</span>
                                    </div>
                                );
                            })()}
                        </div>
                        <div className="level-actions">
                            <button className="admin-action-btn admin-action-btn-view" onClick={() => navigate('/admin/concepts')}>
                                <BookOpen size={14} />
                                Concepts
                            </button>
                            <button className="admin-action-btn admin-action-btn-edit" onClick={() => navigate(`/admin/levels/${level.level_id}/edit`)}>
                                <Edit3 size={14} />
                                Edit
                            </button>
                            {canDeleteContent && (
                                <button className="admin-action-btn admin-action-btn-danger" onClick={() => handleDelete(level.level_id, level.name)}
                                    disabled={level.topic_count > 0} title={level.topic_count > 0 ? 'Remove topics first' : 'Delete level'}>
                                    <Trash2 size={14} />
                                    Delete
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>
            <ConfirmModal
                open={Boolean(deleteTarget)}
                title="Delete Level"
                message={deleteTarget ? `Delete level "${deleteTarget.name}"?` : ''}
                confirmLabel="Delete Level"
                variant="danger"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </div>
    );
};

export default AdminLevels;

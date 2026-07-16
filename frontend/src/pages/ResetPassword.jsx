import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, TriangleAlert } from 'lucide-react';
import api from '../services/api';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import { getErrorMessage } from '../utils/errorHandling';
import './Login/Login.css';

const ResetPassword = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [validToken, setValidToken] = useState(null);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    useEffect(() => {
        const verify = async () => {
            try {
                const res = await api.get(`/api/auth/verify-reset-token/${token}`);
                setValidToken(res.data.valid);
            } catch { setValidToken(false); }
        };
        if (token) verify();
    }, [token]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!password || password.length < 8) { setError('Password must be at least 8 characters.'); return; }
        if (password !== confirm) { setError('Passwords do not match.'); return; }
        setLoading(true);
        setError('');
        try {
            await api.post('/api/auth/reset-password', { token, password });
            sessionStorage.setItem('loginMessage', 'Password reset successfully. Please log in with your new password.');
            navigate('/login');
        } catch (err) {
            setError(getErrorMessage(err, 'Could not reset your password. Please try again.'));
        } finally { setLoading(false); }
    };

    if (validToken === null) return (
        <div className="auth-page login-page">
            <div className="auth-card login-container">
                <p className="auth-status-text">Verifying reset link...</p>
            </div>
        </div>
    );
    if (validToken === false) return (
        <div className="auth-page login-page">
            <div className="auth-card login-container">
                <div className="auth-header">
                    <div className="auth-brand-mark auth-brand-mark-warning" aria-hidden="true">
                        <TriangleAlert size={20} />
                    </div>
                    <div>
                        <h1 className="auth-title login-title">Invalid link</h1>
                        <p className="auth-subtitle login-subtitle">This reset link is invalid or has expired.</p>
                    </div>
                </div>
                <Link to="/forgot-password" className="btn btn-primary btn-full auth-link-button">
                    Request New Link
                </Link>
            </div>
        </div>
    );

    return (
        <div className="auth-page login-page">
            <div className="auth-card login-container">
                <div className="auth-header">
                    <div className="auth-brand-mark" aria-hidden="true">
                        <KeyRound size={20} />
                    </div>
                    <div>
                        <h1 className="auth-title login-title">Reset password</h1>
                        <p className="auth-subtitle login-subtitle">Enter your new password.</p>
                    </div>
                </div>
                {error && (
                    <ErrorMessage
                        message={error}
                        variant="banner"
                        type="error"
                        onDismiss={() => setError('')}
                    />
                )}
                <form onSubmit={handleSubmit}>
                    <div className="password-wrapper">
                        <input type={showPassword ? 'text' : 'password'} placeholder="New password" value={password}
                            onChange={(e) => setPassword(e.target.value)} required className="form-input password-input" disabled={loading} autoFocus autoComplete="new-password" />
                        <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}
                            tabIndex={-1} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                    </div>
                    <div className="password-wrapper">
                        <input type={showConfirm ? 'text' : 'password'} placeholder="Confirm new password" value={confirm}
                            onChange={(e) => setConfirm(e.target.value)} required className="form-input password-input" disabled={loading} autoComplete="new-password" />
                        <button type="button" className="password-toggle" onClick={() => setShowConfirm(!showConfirm)}
                            tabIndex={-1} aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}>
                            {showConfirm ? <EyeOff size={20} /> : <Eye size={20} />}
                        </button>
                    </div>
                    <p className="password-requirements">Use at least 8 characters with uppercase, lowercase, and a number.</p>
                    <button type="submit" disabled={loading} className="btn btn-primary btn-full">
                        {loading ? 'Resetting...' : 'Reset Password'}
                    </button>
                </form>
                <p className="form-footer"><Link to="/login">← Back to Login</Link></p>
            </div>
        </div>
    );
};

export default ResetPassword;

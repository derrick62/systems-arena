import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import api from '../services/api';
import ErrorMessage from '../components/ErrorMessage/ErrorMessage';
import { getErrorMessage } from '../utils/errorHandling';
import './Login/Login.css';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!email.trim()) { setError('Please enter your email.'); return; }
        setLoading(true);
        setError('');
        try {
            await api.post('/api/auth/forgot-password', { email: email.trim() });
            setSent(true);
        } catch (err) {
            setError(getErrorMessage(err, 'Could not send the reset link. Please try again.'));
        } finally {
            setLoading(false);
        }
    };

    if (sent) {
        return (
            <div className="auth-page login-page">
                <div className="auth-card login-container">
                    <div className="auth-header">
                        <div className="auth-brand-mark" aria-hidden="true">
                            <MailCheck size={20} />
                        </div>
                        <div>
                            <h1 className="auth-title login-title">Check your email</h1>
                            <p className="auth-subtitle login-subtitle">
                                If an account with that email exists, we sent a password reset link.
                            </p>
                        </div>
                    </div>
                    <Link to="/login" className="btn btn-primary btn-full auth-link-button">
                        Back to Login
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="auth-page login-page">
            <div className="auth-card login-container">
                <div className="auth-header">
                    <div className="auth-brand-mark" aria-hidden="true">
                        LCA
                    </div>
                    <div>
                        <h1 className="auth-title login-title">Forgot password</h1>
                        <p className="auth-subtitle login-subtitle">Enter your email to receive a reset link.</p>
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
                    <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
                        required className="form-input" disabled={loading} autoFocus />
                    <button type="submit" disabled={loading} className="btn btn-primary btn-full">
                        {loading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                </form>
                <p className="form-footer"><Link to="/login">← Back to Login</Link></p>
            </div>
        </div>
    );
};

export default ForgotPassword;

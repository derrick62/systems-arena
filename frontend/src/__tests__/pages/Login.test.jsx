/**
 * Login.test.jsx
 * --------------
 * Tests for the Login page component.
 */
import '@testing-library/jest-dom';
import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import Login from '../../pages/Login/Login';
import { AuthProvider } from '../../context/AuthContext';
import { refreshAccessSession } from '../../services/api';

// Mock API service
jest.mock('../../services/api', () => ({
    __esModule: true,
    default: {
        post: jest.fn(),
        get: jest.fn(),
    },
    refreshAccessSession: jest.fn().mockRejectedValue({ response: { status: 401 } }),
}));

// Mock useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => mockNavigate,
}));

const renderLogin = () => {
    return render(
        <AuthProvider>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Login />
            </BrowserRouter>
        </AuthProvider>
    );
};

describe('Login Page', () => {
    let consoleLogSpy;

    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.clear();
        consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
    });

    test('renders login form after loading', async () => {
        renderLogin();

        // Wait for the skeleton loading to finish and form to appear
        await waitFor(() => {
            expect(screen.getByLabelText('Username or Email')).toBeInTheDocument();
        });

        expect(screen.getByText('Systems Arena')).toBeInTheDocument();
        expect(screen.getByLabelText('Password')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
    });

    test('checks the refresh session only once under React Strict Mode', async () => {
        render(
            <React.StrictMode>
                <AuthProvider>
                    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                        <Login />
                    </BrowserRouter>
                </AuthProvider>
            </React.StrictMode>
        );

        await waitFor(() => {
            expect(screen.getByLabelText('Username or Email')).toBeInTheDocument();
        });
        expect(refreshAccessSession).toHaveBeenCalledTimes(1);
    });

    test('shows validation error when submitting empty form', async () => {
        const user = userEvent.setup();
        renderLogin();

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
        });

        const submitButton = screen.getByRole('button', { name: /login/i });
        await act(async () => {
            await user.click(submitButton);
        });

        await waitFor(() => {
            expect(screen.getByText(/please fill in all fields/i)).toBeInTheDocument();
        });
    });

    test('fills in form fields correctly', async () => {
        const user = userEvent.setup();
        renderLogin();

        await waitFor(() => {
            expect(screen.getByLabelText('Username or Email')).toBeInTheDocument();
        });

        const usernameInput = screen.getByLabelText('Username or Email');
        const passwordInput = screen.getByLabelText('Password');

        await act(async () => {
            await user.type(usernameInput, 'testuser');
            await user.type(passwordInput, 'password123');
        });

        expect(usernameInput).toHaveValue('testuser');
        expect(passwordInput).toHaveValue('password123');
    });

    test('has link to signup page', async () => {
        renderLogin();

        await waitFor(() => {
            expect(screen.getByLabelText('Username or Email')).toBeInTheDocument();
        });

        const signupLink = screen.getByText(/create one/i);
        expect(signupLink).toHaveAttribute('href', '/signup');
    });
});

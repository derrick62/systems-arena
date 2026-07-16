/**
 * Dashboard.test.jsx
 * ------------------
 * Tests for the Dashboard page component.
 */
import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Dashboard from '../../pages/Dashboard/Dashboard';
import { AuthProvider } from '../../context/AuthContext';
import { NotificationProvider } from '../../context/NotificationContext';
import { SocketProvider } from '../../context/SocketContext';
import { ThemeProvider } from '../../context/ThemeContext';

// Mock API service - MUST be before any imports that use it
const mockApiGet = jest.fn();
jest.mock('../../services/api', () => ({
    __esModule: true,
    default: {
        get: (...args) => mockApiGet(...args),
        getDeduped: (...args) => mockApiGet(...args),
        post: jest.fn(),
    },
}));

// Mock useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => mockNavigate,
}));

jest.mock('../../context/SocketContext', () => {
    const React = require('react');
    const socket = {
        on: jest.fn(),
        off: jest.fn(),
    };

    return {
        __esModule: true,
        SocketProvider: ({ children }) => <>{children}</>,
        useSocket: () => ({
            socket,
            connected: false,
            connectionStatus: 'disconnected',
            isReconnecting: false,
        }),
        default: React.createContext(null),
    };
});

const setupAuthenticatedUser = (username = 'TestPlayer') => {
    localStorage.setItem('user', JSON.stringify({
        user_id: 1,
        username,
        email: 'test@test.com',
        onboarding_completed_at: new Date().toISOString(),
        terms_accepted_at: new Date().toISOString(),
        onboarding_complete: true,
        terms_accepted: true,
    }));
};

const progressPayload = (overrides = {}) => ({
    success: true,
    data: {
        totalMatches: 5,
        wins: 3,
        losses: 2,
        elo: 1250,
        rank: 'Silver II',
        current_streak: 1,
        longest_streak: 3,
        total_xp: 1250,
        username: 'TestPlayer',
        email: 'test@test.com',
        practice: {
            solved: 2,
            totalEngaged: 3,
            conceptsCompleted: 1,
        },
        matchHistory: [
            {
                session_id: 1,
                result: 'win',
                player1_name: 'TestPlayer',
                player2_name: 'Opponent1',
                created_at: new Date().toISOString(),
            },
        ],
        ...overrides,
    },
});

const activeMatchPayload = (data = null) => ({
    success: true,
    data,
});

const conceptAnalyticsPayload = (data = {
    strongestConcepts: [
        {
            conceptId: 1,
            conceptName: 'Variables',
            accuracy: 90,
            attempts: 10,
        },
    ],
    weakestConcepts: [
        {
            conceptId: 4,
            conceptName: 'Loops',
            accuracy: 45,
            attempts: 5,
        },
    ],
    struggleSignals: [
        {
            conceptId: 4,
            conceptName: 'Loops',
            signal: 'Needs recovery practice',
        },
    ],
}) => ({
    success: true,
    data,
});

const recoveryPayload = (items = []) => ({
    success: true,
    data: {
        items,
        total: items.length,
    },
});

const buildDashboardSummary = ({
    progress = progressPayload(),
    activeMatch = activeMatchPayload(),
    recovery = recoveryPayload(),
    conceptAnalytics = conceptAnalyticsPayload(),
} = {}) => {
    const progressData = progress?.data || {};
    const practice = progressData.practice || {};
    const recoveryItems = recovery?.data?.items || [];
    const analyticsData = conceptAnalytics?.data || null;

    const wins = progressData.wins || 0;
    const losses = progressData.losses || 0;
    const totalMatches = progressData.totalMatches || 0;
    const winRate = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;

    const firstRecoveryItem = recoveryItems[0] || null;
    const recoveryConceptName = firstRecoveryItem?.conceptName || firstRecoveryItem?.concept || 'Fundamentals';

    const hasActivity =
        totalMatches > 0 ||
        (practice.solved || 0) > 0 ||
        (practice.totalEngaged || 0) > 0 ||
        (progressData.matchHistory || []).length > 0;

    return {
        success: true,
        data: {
            user: {
                user_id: 1,
                username: progressData.username || 'TestPlayer',
                email: progressData.email || 'test@test.com',
            },

            // Dashboard.jsx expects the summary payload to expose progress-like data.
            progress: progressData,
            userProgress: progressData,

            stats: {
                totalMatches,
                wins,
                losses,

                elo: progressData.elo || 0,
                rating: progressData.elo || 0,
                rankScore: progressData.elo || 0,

                rank: progressData.rank || 'Silver II',
                rankLabel: progressData.rank || 'Silver II',

                current_streak: progressData.current_streak || 0,
                longest_streak: progressData.longest_streak || 0,
                currentStreak: progressData.current_streak || 0,
                longestStreak: progressData.longest_streak || 0,

                total_xp: progressData.total_xp || 0,
                totalXp: progressData.total_xp || 0,
                xp: progressData.total_xp || 0,

                winRate,
                winRateLabel: `${winRate}% WR`,
                winsLabel: `${wins}W`,
                lossesLabel: `${losses}L`,

                level: 1,
                levelTitle: 'Novice',
                readiness: hasActivity ? 35 : 0,
                readinessLabel: hasActivity ? 'Build Fundamentals' : 'Start your readiness path',
            },

            practice,

            matchHistory: progressData.matchHistory || [],

            activeMatch: activeMatch?.data || null,

            recovery: {
                items: recoveryItems,
                total: recoveryItems.length,
            },

            recoveryItems: recoveryItems.map((item) => ({
                ...item,
                title: `Recover ${item.conceptName || item.concept || 'Fundamentals'}`,
                subtitle: item.problemTitle || '',
                actionLabel: 'Start Recovery',
                route: item.route || '/practice',
            })),

            currentMission: firstRecoveryItem
                ? {
                    eyebrow: 'Primary next step',
                    label: 'Primary next step',
                    title: `Recover ${recoveryConceptName}`,
                    description: firstRecoveryItem.reason || 'Rebuild confidence on this concept before moving forward.',
                    actionLabel: 'Continue',
                    route: firstRecoveryItem.route || '/practice',
                    problemTitle: firstRecoveryItem.problemTitle,
                }
                : {
                    eyebrow: 'Primary next step',
                    label: 'Primary next step',
                    title: 'Continue practice',
                    description: 'Keep building your training signal through focused fundamentals practice.',
                    actionLabel: 'Continue',
                    route: '/practice',
                },

            trainingSignals: {
                title: 'Training signals',
                items: [
                    {
                        label: 'Match record',
                        value: `${wins}W ${losses}L`,
                    },
                    {
                        label: 'Win rate',
                        value: `${winRate}% WR`,
                    },
                    {
                        label: 'XP',
                        value: String(progressData.total_xp || 0),
                    },
                ],
            },

            conceptAnalytics: analyticsData,

            isEmpty: !hasActivity,
        },
    };
};

const mockDashboardEndpoints = ({
    progress = progressPayload(),
    activeMatch = activeMatchPayload(),
    recovery = recoveryPayload(),
    conceptAnalytics = conceptAnalyticsPayload(),
    summary,
} = {}) => {
    const dashboardSummary = summary || buildDashboardSummary({
        progress,
        activeMatch,
        recovery,
        conceptAnalytics,
    });

    mockApiGet.mockImplementation((url) => {
        if (url === '/api/dashboard/summary') {
            return Promise.resolve({ data: dashboardSummary });
        }

        if (url === '/api/dashboard/history') {
            return Promise.resolve({
                data: {
                    success: true,
                    data: {
                        matchHistory: progress?.data?.matchHistory || [],
                        achievements: progress?.data?.achievements || [],
                    },
                },
            });
        }

        if (url === '/api/dashboard/recovery') {
            const items = recovery?.data?.items || [];
            return Promise.resolve({
                data: {
                    success: true,
                    data: {
                        recovery: {
                            items,
                            total: items.length,
                        },
                    },
                },
            });
        }

        if (url === '/api/dashboard/concept-insights') {
            return Promise.resolve({
                data: {
                    success: true,
                    data: {
                        conceptAnalytics: conceptAnalytics?.data || null,
                    },
                },
            });
        }

        if (url === '/api/notifications' || url.startsWith('/api/notifications?')) {
            return Promise.resolve({ data: { success: true, data: [] } });
        }

        if (url === '/api/notifications/unread-count') {
            return Promise.resolve({ data: { success: true, data: { unreadCount: 0 } } });
        }

        if (url === '/api/notifications/preferences') {
            return Promise.resolve({
                data: {
                    success: true,
                    data: {
                        match_result: true,
                        challenge_received: true,
                        match_ready: true,
                        achievement_unlocked: true,
                        concept_completed: true,
                        system_announcement: true,
                        account_updated: true,
                    },
                },
            });
        }

        // Kept for backward compatibility in case Dashboard.jsx still calls
        // any of these older endpoints in some branches.
        if (url === '/api/auth/progress') {
            return Promise.resolve({ data: progress });
        }

        if (url === '/api/auth/active-match') {
            return Promise.resolve({ data: activeMatch });
        }

        if (url === '/api/practice/recovery') {
            return Promise.resolve({ data: recovery });
        }

        if (url === '/api/analytics/concepts') {
            return Promise.resolve({ data: conceptAnalytics });
        }

        return Promise.reject(new Error(`Unhandled GET ${url}`));
    });
};

const renderDashboard = () => {
    return render(
        <ThemeProvider>
        <AuthProvider>
            <SocketProvider>
                <NotificationProvider>
                    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                        <Dashboard />
                    </BrowserRouter>
                </NotificationProvider>
            </SocketProvider>
        </AuthProvider>
        </ThemeProvider>
    );
};

describe('Dashboard Page', () => {
    let consoleLogSpy;

    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.clear();
        consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
        setupAuthenticatedUser('TestPlayer');
        mockDashboardEndpoints();
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
    });

    test('renders dashboard shell after loading', async () => {
        renderDashboard();

        await waitFor(() => {
            expect(
                screen.getAllByRole('heading', { name: /continue mastering/i }).length
            ).toBeGreaterThan(0);
        });

        expect(screen.getAllByText(/player cockpit/i).length).toBeGreaterThan(0);
        expect(screen.getAllByLabelText(/player status summary/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/readiness/i).length).toBeGreaterThan(0);
    });

    test('shows the main dashboard action', async () => {
        renderDashboard();

        await waitFor(() => {
            expect(screen.getAllByRole('button', { name: /start next move/i }).length).toBeGreaterThan(0);
        });

        expect(screen.getAllByRole('link', { name: /scenarios/i }).length).toBeGreaterThan(0);
    });

    test('prioritizes recovery practice when recovery items exist', async () => {
        mockDashboardEndpoints({
            recovery: recoveryPayload([
                {
                    conceptId: 4,
                    conceptName: 'Loops',
                    problemId: 91,
                    problemTitle: 'Count Even Values',
                    difficulty: 'Easy',
                    status: 'skipped',
                    reason: 'You skipped this before solving. It is a good recovery target.',
                    route: '/practice/4?problemId=91',
                },
            ]),
        });

        renderDashboard();

        await waitFor(() => {
            expect(screen.getAllByText(/recover loops/i).length).toBeGreaterThan(0);
        });

        expect(
            screen.getAllByText(/you skipped this before solving/i).length
        ).toBeGreaterThan(0);
        expect(screen.getAllByRole('button', { name: /start recovery/i }).length).toBeGreaterThan(0);
    });

    test('displays dashboard summary stats area after loading', async () => {
        renderDashboard();

        await waitFor(() => {
            expect(screen.getAllByText(/win rate/i).length).toBeGreaterThan(0);
        });

        expect(screen.getAllByText(/rank/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/xp/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/silver ii/i).length).toBeGreaterThan(0);
    });

    test('shows empty state when no match or practice history exists', async () => {
        mockDashboardEndpoints({
            progress: progressPayload({
                totalMatches: 0,
                wins: 0,
                losses: 0,
                elo: 0,
                total_xp: 0,
                practice: {
                    solved: 0,
                    totalEngaged: 0,
                    conceptsCompleted: 0,
                },
                matchHistory: [],
            }),
        });

        renderDashboard();

        await waitFor(() => {
            expect(screen.getByText(/start your coding path/i)).toBeInTheDocument();
        });

        expect(screen.getByRole('button', { name: /start practice/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /find a match/i })).toBeInTheDocument();
    });

    test('shows error message when API fails', async () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        mockApiGet.mockImplementation((url) => {
            if (url === '/api/dashboard/summary') {
                return Promise.reject(new Error('Network error'));
            }

            return Promise.reject(new Error(`Unhandled GET ${url}`));
        });

        renderDashboard();

        await waitFor(() => {
            expect(screen.getByText(/failed to load dashboard data/i)).toBeInTheDocument();
        });

        expect(consoleErrorSpy).toHaveBeenCalledWith(
            'Failed to fetch dashboard data:',
            expect.any(Error),
        );

        consoleErrorSpy.mockRestore();
    });
});

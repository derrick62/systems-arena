/**
 * ProtectedRoute.jsx - Route Protection Component
 * ------------------------------------------------
 * Prevents unauthorized access to protected pages by redirecting
 * unauthenticated users to the login page.
 * 
 * @module components/ProtectedRoute
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * ProtectedRoute Component
 * ------------------------
 * Wraps route components that require authentication.
 * Renders the protected content if user is authenticated,
 * otherwise redirects to login page.
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - Protected page content
 * @returns {JSX.Element} Either the protected content or a redirect
 */
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  // If user is not authenticated, redirect to login page
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const onboardingComplete = Boolean(user?.onboarding_complete && user?.terms_accepted);
  if (!onboardingComplete && location.pathname !== "/orientation") {
    return <Navigate to="/orientation" replace state={{ from: location.pathname }} />;
  }

  // User is authenticated, render the protected content
  return children;
};

export default ProtectedRoute;

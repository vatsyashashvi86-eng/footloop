import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { FullScreenSpinner } from './Spinner.jsx';
import Forbidden from '../pages/Forbidden.jsx';

// Wrap private pages:  <Route element={<ProtectedRoute />}> ...pages... </Route>
// Add `adminOnly` for admin pages.
export function ProtectedRoute({ adminOnly = false }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenSpinner />;               // still checking the cookie

  if (!user) {
    // Remember where they were going so login can send them back.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (adminOnly && !isAdmin) return <Forbidden />;          // logged in, but not an admin

  return <Outlet />;
}

// Login/signup are only for logged-out visitors. Logged-in users are sent on.
// This also performs the "return to where you were" redirect after a successful login.
export function GuestRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenSpinner />;
  if (user) return <Navigate to={location.state?.from?.pathname || '/'} replace />;
  return <Outlet />;
}

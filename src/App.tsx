import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Landing } from './pages/Landing';
import { CitizenHome } from './pages/CitizenHome';
import { WorkerDashboard } from './pages/WorkerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { Login } from './pages/Login';
import { CitizenLogin } from './pages/CitizenLogin';
import { WorkerLogin } from './pages/WorkerLogin';
import { ForgotPassword } from './pages/ForgotPassword';
import { AdminLogin } from './pages/AdminLogin';
import { Signup } from './pages/Signup';
import { Profile } from './pages/Profile';
import { Settings } from './pages/Settings';
import { Safety } from './pages/Safety';
import { Guidelines } from './pages/Guidelines';
import { Support } from './pages/Support';
import { WorkerPayments } from './pages/WorkerPayments';
import { TransactionHistory } from './pages/TransactionHistory';
import { useAppStore } from './stores/appStore';

function App() {
  const { user, settings, initializeFirestore } = useAppStore();

  // Initialize Firestore and subscribe to real-time updates
  useEffect(() => {
    initializeFirestore();
  }, [initializeFirestore]);

  useEffect(() => {
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.darkMode]);

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="login" element={!user ? <Login /> : <Navigate to={`/${user.role}`} replace />} />
        <Route path="citizen-login" element={!user ? <CitizenLogin /> : <Navigate to="/citizen" replace />} />
        <Route path="worker-login" element={!user ? <WorkerLogin /> : <Navigate to="/worker" replace />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="admin-login" element={!user ? <AdminLogin /> : <Navigate to="/admin" replace />} />
        <Route path="signup" element={!user ? <Signup /> : <Navigate to={`/${user.role}`} replace />} />

        {/* Public Pages */}
        <Route path="safety" element={<Safety />} />
        <Route path="guidelines" element={<Guidelines />} />
        <Route path="support" element={<Support />} />

        <Route path="profile" element={user ? <Profile /> : <Navigate to="/" replace />} />
        <Route path="settings" element={user ? <Settings /> : <Navigate to="/" replace />} />
        <Route path="worker-payments" element={user?.role === 'worker' ? <WorkerPayments /> : <Navigate to="/" replace />} />

        <Route path="citizen" element={
          user?.role === 'citizen' ? <CitizenHome /> : <Navigate to="/" replace />
        } />

        <Route path="worker" element={
          user?.role === 'worker' ? <WorkerDashboard /> : <Navigate to="/" replace />
        } />

        <Route path="admin" element={
          user?.role === 'admin' ? <AdminDashboard /> : <Navigate to="/" replace />
        } />

        <Route path="admin/transactions" element={
          user?.role === 'admin' ? <TransactionHistory /> : <Navigate to="/" replace />
        } />
      </Route>
    </Routes>
  );
}

export default App;

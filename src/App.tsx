import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ForDermatologistsPage } from './pages/ForDermatologistsPage';
import { ForEmployersPage } from './pages/ForEmployersPage';
import { ContactPage } from './pages/ContactPage';
import { MyScreeningsPage } from './pages/MyScreeningsPage';
import { SubmitPage } from './pages/SubmitPage';
import { AdminPage } from './pages/AdminPage';
import { ProviderPortalPage } from './pages/ProviderPortalPage';
import { LoginPage } from './pages/LoginPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';

const ScrollManager: React.FC = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    // Only query simple element IDs (never auth/error hashes like #access_token=... or #error=...)
    if (hash && /^#[A-Za-z][A-Za-z0-9_-]*$/.test(hash)) {
      try {
        const target = document.querySelector(hash);
        if (target) {
          target.scrollIntoView();
          return;
        }
      } catch {
        // Ignore malformed hash selectors cleanly
      }
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);
  return null;
};

const AdminSessionGuard: React.FC = () => {
  const { user, role, loading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !user || role !== 'admin') return;
    if (pathname !== '/admin') {
      navigate('/admin', { replace: true });
    }
  }, [loading, user, role, pathname, navigate]);

  return null;
};

export const App: React.FC = () => (
  <AuthProvider>
    <BrowserRouter>
      <ScrollManager />
      <AdminSessionGuard />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/for-dermatologists" element={<ForDermatologistsPage />} />
        <Route path="/for-employers" element={<ForEmployersPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/my-screenings" element={<MyScreeningsPage />} />
        <Route path="/submit" element={<SubmitPage />} />
        <Route path="/provider" element={<ProviderPortalPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
      <AuthModal />
    </BrowserRouter>
  </AuthProvider>
);

export default App;

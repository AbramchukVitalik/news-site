import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { api } from './services/api';
import { AuthProvider, useAuth } from './context/AuthContext';
import Header from './components/Header';
import Admin from './pages/Admin';
import Auth from './pages/Auth';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Category from './pages/Category';
import Home from './pages/Home';
import NewsDetail from './pages/NewsDetail';
import Profile from './pages/Profile';
import PublicProfile from './pages/PublicProfile';

function VisitTracker() {
  const location = useLocation();
  const { user } = useAuth();
  const lastVisitKey = useRef('');

  useEffect(() => {
    if (!user?._id) return;

    const path = location.pathname;
    const visitKey = `${user._id}:${path}`;
    if (lastVisitKey.current === visitKey) return;

    lastVisitKey.current = visitKey;
    api.post('/analytics/visit', { path }).catch(() => {});
  }, [location.pathname, user?._id]);

  return null;
}

function Shell() {
  const {
    loading
  } = useAuth();
  if (loading) {
    return <div className="loading-screen">
        ПУЛЬС<span>.</span>
      </div>;
  }
  return <div className="app-shell">
      <VisitTracker />
      <Header />

      <div className="app-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/news/:slug" element={<NewsDetail />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/users/:id" element={<PublicProfile />} />
          <Route path="/category/:slug" element={<Category />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="*" element={<main className="container">
                <h1>Страница не найдена</h1>
              </main>} />
        </Routes>
      </div>

      <footer className="footer">
        <div className="container footer-inner">
          <span className="brand-text">
            ПУЛЬС<span>.</span>
          </span>
          <span>Новости, которые имеют значение.</span>
          <span>© {new Date().getFullYear()} Пульс</span>
        </div>
      </footer>
    </div>;
}

export default function App() {
  return <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>;
}

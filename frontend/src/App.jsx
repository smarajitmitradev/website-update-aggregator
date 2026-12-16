import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './components/AdminLayout';
import { useAuth } from './context/AuthContext';
import AdminOverview from './pages/AdminOverview';
import AdminSettings from './pages/AdminSettings';
import AdminUpdates from './pages/AdminUpdates';
import AdminWebsites from './pages/AdminWebsites';
import Home from './pages/Home';
import Login from './pages/Login';
import WebsitePage from './pages/WebsitePage';

function ProtectedAdmin() {
  const { admin, checking } = useAuth();
  if (checking) return <div className="grid min-h-screen place-items-center text-sm text-muted">Checking administrator session…</div>;
  return admin ? <AdminLayout /> : <Navigate to="/admin/login" replace />;
}

export default function App() {
  return <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/website/:slug" element={<WebsitePage />} />
    <Route path="/admin/login" element={<Login />} />
    <Route path="/admin" element={<ProtectedAdmin />}>
      <Route index element={<AdminOverview />} />
      <Route path="websites" element={<AdminWebsites />} />
      <Route path="updates" element={<AdminUpdates />} />
      <Route path="settings" element={<AdminSettings />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

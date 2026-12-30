import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Workers from './pages/Workers.jsx';
import Assignments from './pages/Assignments.jsx';
import Reports from './pages/Reports.jsx';
import WhatsApp from './pages/WhatsApp.jsx';
import Settings from './pages/Settings.jsx';
import Portal from './pages/Portal.jsx';
import AIAssistant from './pages/AIAssistant.jsx';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-10 text-center text-slate-500">Loading…</div>;
  if (!user) return <Login />;

  if (user.role === 'auditor') {
    // Auditors get a single read-only portal.
    return (
      <Layout>
        <Routes>
          <Route path="/" element={<Portal />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    );
  }
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/workers" element={<Workers />} />
        <Route path="/assignments" element={<Assignments />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/ai-assistant" element={<AIAssistant />} />
        <Route path="/whatsapp" element={<WhatsApp />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

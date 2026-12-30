import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, ClipboardList, ScanLine, MessageCircle, Settings, LogOut, Sun, Moon, Monitor, ShieldCheck, Bot } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { useTheme } from '../theme.jsx';

const adminNav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/workers', label: 'Manage Workers', icon: Users },
  { to: '/assignments', label: 'Daily Assignments', icon: ClipboardList },
  { to: '/reports', label: 'Scanning Reports', icon: ScanLine },
  { to: '/ai-assistant', label: 'AI Assistant', icon: Bot },
  { to: '/whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function ThemeSelect() {
  const { mode, setMode } = useTheme();
  const opts = [['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['auto', Monitor, 'Auto']];
  return (
    <div className="inline-flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-700" role="group" aria-label="Theme">
      {opts.map(([v, Icon, l]) => (
        <button key={v} onClick={() => setMode(v)} title={l} aria-pressed={mode === v}
          className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs ${mode === v ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
          <Icon size={14} /> <span className="hidden sm:inline">{l}</span>
        </button>
      ))}
    </div>
  );
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const isAdmin = user.role === 'admin';
  return (
    <div className="min-h-screen md:flex">
      {isAdmin && (
        <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:block">
          <div className="mb-6 flex items-center gap-2 font-semibold"><ShieldCheck className="text-indigo-600" /> Auditor System</div>
          <nav className="space-y-1">
            {adminNav.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </nav>
        </aside>
      )}
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-sm">
            <span className="font-medium">{user.name}</span>
            <span className="badge ml-2 bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">{isAdmin ? 'Admin' : 'Auditor (view only)'}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeSelect />
            <button className="btn-ghost" onClick={logout}><LogOut size={14} /> Logout</button>
          </div>
        </header>
        {isAdmin && (
          <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900 md:hidden">
            {adminNav.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs ${isActive ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                <Icon size={14} /> {label}
              </NavLink>
            ))}
          </nav>
        )}
        <main className="mx-auto max-w-6xl p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

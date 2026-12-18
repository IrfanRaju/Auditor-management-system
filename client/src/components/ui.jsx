import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../theme.jsx';

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, children }) => (
  <div><label className="label">{label}</label>{children}</div>
);

export const PageTitle = ({ title, children }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
    <h1 className="text-xl font-semibold">{title}</h1><div className="flex gap-2">{children}</div>
  </div>
);

export const Stat = ({ label, value, sub }) => (
  <div className="card">
    <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
    <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    {sub && <div className="text-xs text-slate-500 dark:text-slate-400">{sub}</div>}
  </div>
);

export const Alert = ({ kind = 'error', children }) => children ? (
  <div role="alert" className={`mb-3 rounded-lg px-3 py-2 text-sm ${kind === 'error' ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300' : kind === 'warn' ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'}`}>{children}</div>
) : null;

const statusColor = {
  scheduled: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};
export const StatusBadge = ({ status }) => <span className={`badge ${statusColor[status]}`}>{status}</span>;

// Progress chart: daily / weekly / monthly products scanned (single series, one color, no legend needed).
export function ProgressChart({ summary }) {
  const { dark } = useTheme();
  const [view, setView] = useState('daily');
  const [table, setTable] = useState(false);
  const rows = {
    daily: summary.daily.map((r) => ({ label: r.date.slice(5), full: r.date, total: r.total })),
    weekly: summary.weekly.map((r) => ({ label: r.weekStart.slice(5), full: 'Week of ' + r.weekStart, total: r.total })),
    monthly: summary.monthly.map((r) => ({ label: r.month, full: r.month, total: r.total })),
  }[view];
  const bar = dark ? '#818cf8' : '#4f46e5';
  const grid = dark ? '#334155' : '#e2e8f0';
  const axis = dark ? '#94a3b8' : '#64748b';
  return (
    <div className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Products scanned</h2>
        <div className="flex gap-1">
          {['daily', 'weekly', 'monthly'].map((v) => (
            <button key={v} onClick={() => setView(v)} className={`rounded-md px-2.5 py-1 text-xs capitalize ${view === v ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{v}</button>
          ))}
          <button onClick={() => setTable(!table)} className="rounded-md bg-slate-100 px-2.5 py-1 text-xs dark:bg-slate-800">{table ? 'Chart' : 'Table'}</button>
        </div>
      </div>
      {table ? (
        <table className="w-full"><thead><tr><th className="th">Period</th><th className="th text-right">Products</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.full} className="border-t border-slate-100 dark:border-slate-800"><td className="td">{r.full}</td><td className="td text-right tabular-nums">{r.total}</td></tr>)}</tbody></table>
      ) : (
        <div style={{ height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: axis, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: axis, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: dark ? '#1e293b' : '#f1f5f9' }}
                contentStyle={{ background: dark ? '#0f172a' : '#fff', border: `1px solid ${grid}`, borderRadius: 8, color: dark ? '#f1f5f9' : '#0f172a' }}
                labelFormatter={(_, p) => p?.[0]?.payload?.full} formatter={(v) => [v, 'Products scanned']} />
              <Bar dataKey="total" fill={bar} radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function useLoad(fn, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    fn().then((d) => live && setData(d)).catch((e) => live && setError(e.message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, reload: () => setTick((t) => t + 1), setData };
}

export const waLink = (phone, text) => {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '92' + d.slice(1);
  else if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
};

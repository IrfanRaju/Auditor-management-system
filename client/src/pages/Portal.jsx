import { api, todayStr } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, ProgressChart, Stat, StatusBadge, useLoad } from '../components/ui.jsx';

// Read-only auditor portal: personal details, own assignments, own progress.
export default function Portal() {
  const { user } = useAuth();
  const { data: s, error } = useLoad(() => api('/reports/summary?today=' + todayStr()));
  const { data: assignments } = useLoad(() => api('/assignments'));
  const { data: reports } = useLoad(() => api('/reports'));
  if (error) return <Alert>{error}</Alert>;
  if (!s) return <div className="text-slate-500">Loading…</div>;
  const done = s.assignments.completed, total = s.assignments.total - s.assignments.cancelled;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">My progress</h1>
      <div className="card text-sm">
        <h2 className="mb-2 font-semibold">My details</h2>
        <div className="grid gap-1 sm:grid-cols-3"><div><span className="text-slate-500">Name:</span> {user.name}</div><div><span className="text-slate-500">Username:</span> {user.username}</div><div><span className="text-slate-500">Contact:</span> {user.phone || '—'}</div></div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Scanned today" value={s.totals.today} />
        <Stat label="This week" value={s.totals.week} />
        <Stat label="This month" value={s.totals.month} />
        <Stat label="Assignments done" value={`${done}/${total}`} sub={`${pct}% complete`} />
      </div>
      <div className="card">
        <div className="mb-1 flex justify-between text-xs text-slate-500"><span>Assignment completion</span><span>{pct}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full rounded-full bg-indigo-600" style={{ width: pct + '%' }} /></div>
      </div>
      <ProgressChart summary={s} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card overflow-x-auto p-0">
          <h2 className="p-4 pb-2 font-semibold">My assignments</h2>
          <table className="w-full"><thead><tr><th className="th">Date</th><th className="th">Brand / Location</th><th className="th">Status</th></tr></thead><tbody>
            {(assignments || []).map((a) => (
              <tr key={a._id} className="border-t border-slate-100 dark:border-slate-800"><td className="td whitespace-nowrap">{a.date} {a.time}</td><td className="td">{a.brand}<div className="text-xs text-slate-500">{a.location}</div></td><td className="td"><StatusBadge status={a.status} /></td></tr>
            ))}
            {assignments && !assignments.length && <tr><td className="td text-slate-500" colSpan={3}>No assignments yet.</td></tr>}
          </tbody></table>
        </div>
        <div className="card overflow-x-auto p-0">
          <h2 className="p-4 pb-2 font-semibold">My scanning history</h2>
          <table className="w-full"><thead><tr><th className="th">Date</th><th className="th text-right">Products scanned</th></tr></thead><tbody>
            {(reports || []).map((r) => (
              <tr key={r._id} className="border-t border-slate-100 dark:border-slate-800"><td className="td">{r.date}</td><td className="td text-right tabular-nums">{r.productsScanned}</td></tr>
            ))}
            {reports && !reports.length && <tr><td className="td text-slate-500" colSpan={2}>No reports yet.</td></tr>}
          </tbody></table>
        </div>
      </div>
    </div>
  );
}

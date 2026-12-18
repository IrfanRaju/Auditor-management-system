import { api, todayStr } from '../api.js';
import { Alert, PageTitle, ProgressChart, Stat, StatusBadge, useLoad } from '../components/ui.jsx';

export default function Dashboard() {
  const { data: s, error } = useLoad(() => api('/reports/summary?today=' + todayStr()));
  const { data: today } = useLoad(() => api('/assignments?date=' + todayStr()));
  if (error) return <Alert>{error}</Alert>;
  if (!s) return <div className="text-slate-500">Loading…</div>;
  return (
    <div className="space-y-4">
      <PageTitle title="Admin Dashboard" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Scanned today" value={s.totals.today} />
        <Stat label="This week" value={s.totals.week} />
        <Stat label="This month" value={s.totals.month} />
        <Stat label="All time" value={s.totals.allTime} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2"><ProgressChart summary={s} /></div>
        <div className="card">
          <h2 className="mb-2 font-semibold">Assignments</h2>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="text-xl font-semibold">{s.assignments.scheduled}</div><div className="text-xs text-slate-500">Scheduled</div></div>
            <div><div className="text-xl font-semibold">{s.assignments.completed}</div><div className="text-xs text-slate-500">Completed</div></div>
            <div><div className="text-xl font-semibold">{s.assignments.cancelled}</div><div className="text-xs text-slate-500">Cancelled</div></div>
          </div>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card overflow-x-auto">
          <h2 className="mb-2 font-semibold">Auditor progress (this month)</h2>
          <table className="w-full"><tbody>
            {s.byAuditor.map((a) => (
              <tr key={a.id} className="border-t border-slate-100 dark:border-slate-800"><td className="td">{a.name}{!a.active && ' (inactive)'}</td><td className="td text-right tabular-nums">{a.month}</td></tr>
            ))}
            {!s.byAuditor.length && <tr><td className="td text-slate-500">No auditors yet. Add them in Manage Workers.</td></tr>}
          </tbody></table>
        </div>
        <div className="card overflow-x-auto">
          <h2 className="mb-2 font-semibold">Today's assignments</h2>
          <table className="w-full"><tbody>
            {(today || []).map((a) => (
              <tr key={a._id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="td">{a.auditor?.name}<div className="text-xs text-slate-500">{a.brand} · {a.location}</div></td>
                <td className="td text-right">{a.time}<div><StatusBadge status={a.status} /></div></td>
              </tr>
            ))}
            {today && !today.length && <tr><td className="td text-slate-500">Nothing scheduled today.</td></tr>}
          </tbody></table>
        </div>
      </div>
    </div>
  );
}

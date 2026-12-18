import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, todayStr } from '../api.js';
import { Alert, Field, Modal, PageTitle, useLoad } from '../components/ui.jsx';

export default function Reports() {
  const [auditor, setAuditor] = useState('');
  const [date, setDate] = useState('');
  const [brand, setBrand] = useState('');
  const query = new URLSearchParams();
  if (auditor) query.set('auditor', auditor);
  if (date) query.set('date', date);
  if (brand.trim()) query.set('brand', brand.trim());
  const search = query.toString();
  const queryString = search ? '?' + search : '';
  const { data, error, reload } = useLoad(() => {
    return api('/reports' + queryString);
  }, [auditor, date, brand]);
  const { data: totalData, error: totalError } = useLoad(() => {
    return api('/reports/total' + queryString);
  }, [auditor, date, brand]);
  const { data: auditors } = useLoad(() => api('/workers?role=auditor'));
  const [form, setForm] = useState(null);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { await api('/reports', { method: 'POST', body: form }); setForm(null); reload(); } catch (x) { setErr(x.message); }
  };
  const remove = async (r) => { if (confirm('Delete this report?')) { await api('/reports/' + r._id, { method: 'DELETE' }); reload(); } };
  const groupedReports = (data || []).reduce((groups, report) => {
    if (!groups[report.date]) groups[report.date] = [];
    groups[report.date].push(report);
    return groups;
  }, {});

  return (
    <div>
      <PageTitle title="Daily Scanning Reports">
        <div className="flex flex-wrap gap-2">
          <select className="input !w-auto" value={auditor} onChange={(e) => setAuditor(e.target.value)}>
            <option value="">All auditors</option>{(auditors || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <input className="input !w-auto" type="date" aria-label="Filter by date" value={date} onChange={(e) => setDate(e.target.value)} />
          <input className="input !w-40" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Filter by brand" aria-label="Filter by brand" />
          <button className="btn-primary" onClick={() => { setErr(''); setForm({ auditor: auditor || auditors?.[0]?.id || '', date: todayStr(), productsScanned: '', brand: '', location: '', notes: '' }); }}><Plus size={16} /> Enter report</button>
        </div>
      </PageTitle>
      <Alert>{error || totalError}</Alert>
      <div className="card mb-4">
        <div className="text-sm text-slate-500 dark:text-slate-400">Total products scanned in filtered reports</div>
        <div className="mt-1 text-2xl font-semibold tabular-nums">{totalData ? totalData.total.toLocaleString() : '—'}</div>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead><tr><th className="th">Auditor</th><th className="th text-right">Products scanned</th><th className="th">Brand</th><th className="th">Notes</th><th className="th" /></tr></thead>
          {Object.entries(groupedReports).map(([reportDate, reports], groupIndex, groups) => (
            <tbody key={reportDate}>
              <tr><td className="td border-t border-slate-200 bg-slate-50 font-semibold dark:border-slate-700 dark:bg-slate-800" colSpan={5}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Date: {reportDate}</span>
                  <span className="text-sm font-medium">Daily total: {reports.reduce((sum, report) => sum + Number(report.productsScanned || 0), 0).toLocaleString()}</span>
                </div>
              </td></tr>
              {reports.map((r) => (
                <tr key={r._id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td">{r.auditor?.name}</td><td className="td text-right font-medium tabular-nums">{r.productsScanned}</td>
                  <td className="td">{r.brand || '—'}</td><td className="td">{r.notes || '—'}</td>
                  <td className="td text-right"><button className="p-1 text-red-600" onClick={() => remove(r)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
              {groupIndex < groups.length - 1 && <tr aria-hidden="true"><td className="h-4 border-0 p-0" colSpan={5} /></tr>}
            </tbody>
          ))}
          {data && !data.length && <tbody><tr><td className="td text-slate-500" colSpan={5}>No reports for the selected filters.</td></tr></tbody>}
        </table>
      </div>
      {form && (
        <Modal title="Enter scanning report" onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <Alert>{err}</Alert>
            <Field label="Auditor"><select className="input" value={form.auditor} onChange={set('auditor')} required><option value="" disabled>Select auditor</option>{(auditors || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Date"><input className="input" type="date" value={form.date} onChange={set('date')} required /></Field>
              <Field label="Products scanned"><input className="input" type="number" min="0" step="1" value={form.productsScanned} onChange={set('productsScanned')} required /></Field>
              <Field label="Brand (optional)"><input className="input" value={form.brand} onChange={set('brand')} /></Field>
              <Field label="Location (optional)"><input className="input" value={form.location} onChange={set('location')} /></Field>
            </div>
            <Field label="Notes"><textarea className="input" rows={2} value={form.notes} onChange={set('notes')} /></Field>
            <p className="text-xs text-slate-500">One report per auditor, date, and brand. Saving again for the same combination updates it.</p>
            <button className="btn-primary w-full">Save report</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

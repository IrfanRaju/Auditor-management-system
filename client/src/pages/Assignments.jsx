import { useState } from 'react';
import { Ban, Pencil, Plus, CheckCircle2, Trash2 } from 'lucide-react';
import { api, todayStr } from '../api.js';
import { Alert, Field, Modal, PageTitle, StatusBadge, useLoad } from '../components/ui.jsx';

export default function Assignments() {
  const [date, setDate] = useState('');
  const { data, error, reload } = useLoad(() => api('/assignments' + (date ? '?date=' + date : '')), [date]);
  const { data: auditors } = useLoad(() => api('/workers?role=auditor'));
  const [form, setForm] = useState(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const active = (auditors || []).filter((a) => a.active);

  const showWa = (w) => w && setNote(w.ok ? { kind: 'ok', text: 'WhatsApp notification sent.' } : { kind: 'warn', text: 'Saved, but WhatsApp was not sent: ' + w.detail });

  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { auditor: form.auditor, date: form.date, time: form.time, location: form.location, brand: form.brand, notes: form.notes, status: form.status };
      const r = await api(form._id ? '/assignments/' + form._id : '/assignments', { method: form._id ? 'PUT' : 'POST', body });
      setForm(null); showWa(r.whatsapp); reload();
    } catch (x) { setErr(x.message); }
  };
  const cancel = async (a) => {
    if (!confirm('Cancel this assignment? The auditor will be notified on WhatsApp.')) return;
    try { const r = await api(`/assignments/${a._id}/cancel`, { method: 'POST' }); showWa(r.whatsapp); reload(); } catch (x) { alert(x.message); }
  };
  const remove = async (a) => {
    if (!confirm('Delete this assignment permanently? This cannot be undone.')) return;
    try { await api('/assignments/' + a._id, { method: 'DELETE' }); reload(); } catch (x) { alert(x.message); }
  };
  const complete = async (a) => { try { await api('/assignments/' + a._id, { method: 'PUT', body: { status: 'completed' } }); reload(); } catch (x) { alert(x.message); } };

  return (
    <div>
      <PageTitle title="Daily Assignments">
        <input type="date" className="input !w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn-primary" onClick={() => { setErr(''); setForm({ auditor: active[0]?._id || active[0]?.id || '', date: todayStr(), time: '09:00', location: '', brand: '', notes: '' }); }}><Plus size={16} /> New</button>
      </PageTitle>
      <Alert>{error}</Alert>
      {note && <Alert kind={note.kind}>{note.text}</Alert>}
      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead><tr><th className="th">Date</th><th className="th">Auditor</th><th className="th">Brand</th><th className="th">Location</th><th className="th">Status</th><th className="th">WhatsApp</th><th className="th" /></tr></thead>
          <tbody>
            {(data || []).map((a) => (
              <tr key={a._id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="td whitespace-nowrap">{a.date} {a.time}</td><td className="td">{a.auditor?.name}</td><td className="td">{a.brand}</td><td className="td">{a.location}</td>
                <td className="td"><StatusBadge status={a.status} /></td>
                <td className="td text-xs" title={a.whatsapp?.detail}>{a.whatsapp ? (a.whatsapp.ok ? '✔ sent' : '✖ not sent') : '—'}</td>
                <td className="td whitespace-nowrap text-right">
                  {a.status === 'scheduled' && <button className="p-1 text-emerald-600" title="Mark completed" onClick={() => complete(a)}><CheckCircle2 size={15} /></button>}
                  {a.status !== 'cancelled' && <button className="p-1" title="Edit" onClick={() => { setErr(''); setForm({ ...a, auditor: a.auditor?._id }); }}><Pencil size={15} /></button>}
                  {a.status === 'scheduled' && <button className="p-1 text-red-600" title="Cancel" onClick={() => cancel(a)}><Ban size={15} /></button>}
                  <button className="p-1 text-red-600" title="Delete" aria-label="Delete assignment" onClick={() => remove(a)}><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}
            {data && !data.length && <tr><td className="td text-slate-500" colSpan={7}>No assignments.</td></tr>}
          </tbody>
        </table>
      </div>
      {form && (
        <Modal title={form._id ? 'Edit assignment' : 'New assignment'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <Alert>{err}</Alert>
            <Field label="Auditor"><select className="input" value={form.auditor} onChange={set('auditor')} required>
              <option value="" disabled>Select auditor</option>
              {active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select></Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Brand"><input className="input" value={form.brand} onChange={set('brand')} required /></Field>
              <Field label="Location"><input className="input" value={form.location} onChange={set('location')} required /></Field>
              <Field label="Date"><input className="input" type="date" value={form.date} onChange={set('date')} required /></Field>
              <Field label="Time"><input className="input" type="time" value={form.time} onChange={set('time')} /></Field>
            </div>
            <Field label="Notes"><textarea className="input" rows={2} value={form.notes} onChange={set('notes')} /></Field>
            <p className="text-xs text-slate-500">Saving sends a WhatsApp notification to the auditor.</p>
            <button className="btn-primary w-full">Save assignment</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

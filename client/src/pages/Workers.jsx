import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Alert, Field, Modal, PageTitle, useLoad } from '../components/ui.jsx';

const empty = { name: '', username: '', phone: '', cnic: '', role: 'auditor', password: '' };

export default function Workers() {
  const { data, error, reload } = useLoad(() => api('/workers'));
  const [form, setForm] = useState(null); // null | {…}
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { ...form };
      if (form.id && !body.password) delete body.password;
      await api(form.id ? '/workers/' + form.id : '/workers', { method: form.id ? 'PUT' : 'POST', body });
      setForm(null); reload();
    } catch (x) { setErr(x.message); }
  };
  const toggle = async (w) => { try { await api('/workers/' + w.id, { method: 'PUT', body: { active: !w.active } }); reload(); } catch (x) { alert(x.message); } };
  const remove = async (w) => {
    if (!confirm(`Delete ${w.name}? Their assignments and reports will be deleted too.`)) return;
    try { await api('/workers/' + w.id, { method: 'DELETE' }); reload(); } catch (x) { alert(x.message); }
  };

  return (
    <div>
      <PageTitle title="Manage Workers"><button className="btn-primary" onClick={() => { setErr(''); setForm(empty); }}><Plus size={16} /> Add worker</button></PageTitle>
      <Alert>{error}</Alert>
      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead><tr><th className="th">Name</th><th className="th">Username</th><th className="th">Contact</th><th className="th">CNIC</th><th className="th">Role</th><th className="th">Status</th><th className="th" /></tr></thead>
          <tbody>
            {(data || []).map((w) => (
              <tr key={w.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="td font-medium">{w.name}</td><td className="td">{w.username}</td><td className="td">{w.phone || '—'}</td><td className="td whitespace-nowrap">{w.cnic || '—'}</td>
                <td className="td capitalize">{w.role}</td>
                <td className="td"><button onClick={() => toggle(w)} className={`badge ${w.active ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}`}>{w.active ? 'Active' : 'Inactive'}</button></td>
                <td className="td whitespace-nowrap text-right">
                  <button className="p-1" title="Edit" onClick={() => { setErr(''); setForm({ ...w, password: '' }); }}><Pencil size={15} /></button>
                  <button className="p-1 text-red-600" title="Delete" onClick={() => remove(w)}><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {form && (
        <Modal title={form.id ? 'Edit worker' : 'Add worker'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <Alert>{err}</Alert>
            <Field label="Full name"><input className="input" value={form.name} onChange={set('name')} required /></Field>
            <Field label="Contact number (WhatsApp)"><input className="input" value={form.phone} onChange={set('phone')} placeholder="03XXXXXXXXX" /></Field>
            <Field label="CNIC number (optional)"><input className="input" value={form.cnic || ''} onChange={set('cnic')} placeholder="12345-1234567-1" inputMode="numeric" maxLength={15} /></Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Username"><input className="input" value={form.username} onChange={set('username')} required /></Field>
              <Field label="Role"><select className="input" value={form.role} onChange={set('role')}><option value="auditor">Auditor</option><option value="admin">Admin</option></select></Field>
            </div>
            <Field label={form.id ? 'New password (leave blank to keep)' : 'Password'}><input className="input" type="text" value={form.password} onChange={set('password')} required={!form.id} minLength={form.id && !form.password ? undefined : 6} autoComplete="new-password" /></Field>
            <button className="btn-primary w-full">Save</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

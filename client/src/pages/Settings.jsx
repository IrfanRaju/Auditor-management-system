import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, Field, PageTitle } from '../components/ui.jsx';

export default function Settings() {
  const { user, applyNewSession } = useAuth();
  const [f, setF] = useState({ currentPassword: '', newUsername: user.username, newPassword: '', confirm: '' });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    if (f.newPassword && f.newPassword !== f.confirm) return setMsg({ kind: 'error', text: 'New passwords do not match' });
    try {
      const d = await api('/auth/credentials', { method: 'PUT', body: { currentPassword: f.currentPassword, newUsername: f.newUsername, newPassword: f.newPassword || undefined } });
      applyNewSession(d);
      setF({ currentPassword: '', newUsername: d.user.username, newPassword: '', confirm: '' });
      setMsg({ kind: 'ok', text: d.message });
    } catch (x) { setMsg({ kind: 'error', text: x.message }); }
  };

  return (
    <div className="max-w-md">
      <PageTitle title="Admin login settings" />
      <form onSubmit={submit} className="card space-y-3">
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <Field label="Username"><input className="input" value={f.newUsername} onChange={set('newUsername')} required /></Field>
        <Field label="New password (leave blank to keep current)"><input className="input" type="password" value={f.newPassword} onChange={set('newPassword')} autoComplete="new-password" minLength={f.newPassword ? 6 : undefined} /></Field>
        <Field label="Confirm new password"><input className="input" type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></Field>
        <Field label="Current password (required)"><input className="input" type="password" value={f.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" required /></Field>
        <button className="btn-primary w-full">Update login details</button>
        <p className="text-xs text-slate-500">Auditor passwords can be reset from Manage Workers.</p>
      </form>
    </div>
  );
}

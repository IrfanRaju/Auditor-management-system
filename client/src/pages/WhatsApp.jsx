import { useState } from 'react';
import { ExternalLink, Send } from 'lucide-react';
import { api } from '../api.js';
import { Alert, Field, PageTitle, useLoad, waLink } from '../components/ui.jsx';

export default function WhatsApp() {
  const { data: st } = useLoad(() => api('/whatsapp/status'));
  const { data: assignments } = useLoad(() => api('/assignments'));
  const { data: reports } = useLoad(() => api('/reports'));
  const { data: workers } = useLoad(() => api('/workers'));
  const [type, setType] = useState('assignment');
  const [rid, setRid] = useState('');
  const [action, setAction] = useState('created');
  const [to, setTo] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = type === 'assignment' ? assignments : reports;

  const generate = async () => {
    setMsg(null);
    try { const r = await api('/whatsapp/compose', { method: 'POST', body: { type, id: rid, action } }); setText(r.text); if (r.phone) setTo(r.phone); }
    catch (e) { setMsg({ kind: 'error', text: e.message }); }
  };
  const send = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api('/whatsapp/send', { method: 'POST', body: { to: to.split(/[,\s]+/).filter(Boolean), text } });
      setMsg(r.ok ? { kind: 'ok', text: 'Message sent: ' + r.results.map((x) => x.to).join(', ') } : { kind: 'error', text: r.results.map((x) => `${x.to || '-'}: ${x.detail}`).join('; ') });
    } catch (e) { setMsg({ kind: 'error', text: e.message }); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <PageTitle title="WhatsApp Settings" />
      <div className="card text-sm">
        <div className="font-medium">API status: {st?.configured ? <span className="text-emerald-600">Connected (credentials set)</span> : <span className="text-amber-600">Not configured</span>}</div>
        {st && <div className="mt-1 text-slate-500">Mode: {st.mode === 'template' ? `template “${st.templateName}”` : 'plain text'} · Extra recipient: {st.extraRecipient || 'none'}</div>}
        {st && !st.configured && <p className="mt-2 text-slate-500">Set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID in the server environment to send automatically. “Open in WhatsApp” works without any setup.</p>}
      </div>
      <div className="card space-y-3">
        <h2 className="font-semibold">Generate or write a message</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Based on"><select className="input" value={type} onChange={(e) => { setType(e.target.value); setRid(''); }}><option value="assignment">Assignment</option><option value="report">Scanning report</option></select></Field>
          {type === 'assignment' && <Field label="Message type"><select className="input" value={action} onChange={(e) => setAction(e.target.value)}><option value="created">New</option><option value="updated">Updated</option><option value="cancelled">Cancelled</option></select></Field>}
        </div>
        <Field label="Record"><select className="input" value={rid} onChange={(e) => setRid(e.target.value)}>
          <option value="">— select —</option>
          {(list || []).map((r) => <option key={r._id} value={r._id}>{r.date} · {r.auditor?.name}{r.brand ? ' · ' + r.brand : ''}</option>)}
        </select></Field>
        <button className="btn-ghost" disabled={!rid} onClick={generate}>Generate message</button>
        <hr className="border-slate-200 dark:border-slate-800" />
        <Field label="Quick fill recipient">
          <select className="input" value="" onChange={(e) => e.target.value && setTo(e.target.value)}>
            <option value="">— choose a worker —</option>{(workers || []).filter((w) => w.phone).map((w) => <option key={w.id} value={w.phone}>{w.name} ({w.phone})</option>)}
          </select>
        </Field>
        <Field label="Recipient number(s) — comma separated, each gets its own message"><input className="input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="03XXXXXXXXX" /></Field>
        <Field label="Message (editable)"><textarea className="input" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Generate a message above or type your own…" /></Field>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-green" disabled={busy || !text || !to} onClick={send}><Send size={15} /> {busy ? 'Sending…' : 'Send via WhatsApp API'}</button>
          <a className={`btn-ghost ${!text || !to ? 'pointer-events-none opacity-50' : ''}`} href={waLink(to.split(/[,\s]+/)[0], text)} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open in WhatsApp</a>
        </div>
      </div>
    </div>
  );
}

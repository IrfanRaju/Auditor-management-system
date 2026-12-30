import { useState } from 'react';
import { Bot, Send, Sparkles, WandSparkles } from 'lucide-react';
import { api, todayStr } from '../api.js';
import { Alert, Field, PageTitle, StatusBadge, useLoad } from '../components/ui.jsx';

export default function AIAssistant() {
  const { data: auditors } = useLoad(() => api('/workers?role=auditor'));
  const { data: health } = useLoad(() => api('/nlp/health'));
  const [sentence, setSentence] = useState('');
  const [parsed, setParsed] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Ask about today’s or tomorrow’s assignments, pending work, completed assignments, or an auditor’s history.' },
  ]);

  const parseAssignment = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setParsed(null);
    setParsing(true);
    try {
      const result = await api('/nlp/assignment/parse', {
        method: 'POST',
        body: { text: sentence },
      });
      setParsed({
        auditor: result.auditor?.id || '',
        brand: result.brand || '',
        location: result.location || '',
        date: result.date || todayStr(),
        time: result.time || '',
        taskType: result.taskType || 'Store Auditing',
        sourceText: result.sourceText || sentence,
      });
      if (result.needsReview) {
        setNotice('Some details were not confidently identified. Review and complete every field before saving.');
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setParsing(false);
    }
  };

  const updateParsed = (key) => (event) => {
    const value = event.target.value;
    setParsed((current) => ({ ...current, [key]: value }));
  };

  const saveAssignment = async () => {
    setError('');
    setNotice('');
    if (!parsed?.auditor || !parsed.brand.trim() || !parsed.location.trim() || !parsed.date) {
      setError('Select an auditor and complete the brand, location, and date fields.');
      return;
    }

    setSaving(true);
    try {
      const result = await api('/assignments', {
        method: 'POST',
        body: {
          auditor: parsed.auditor,
          brand: parsed.brand.trim(),
          location: parsed.location.trim(),
          date: parsed.date,
          time: parsed.time,
          notes: parsed.taskType,
        },
      });
      setParsed(null);
      setSentence('');
      setNotice(result.whatsapp?.ok
        ? 'Assignment saved. The WhatsApp notification was sent.'
        : `Assignment saved. WhatsApp notification status: ${result.whatsapp?.detail || 'not configured'}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const ask = async (event) => {
    event.preventDefault();
    const question = chatQuestion.trim();
    if (!question || chatLoading) return;

    setMessages((current) => [...current, { role: 'user', text: question }]);
    setChatQuestion('');
    setChatLoading(true);
    try {
      const result = await api('/nlp/chat', {
        method: 'POST',
        body: { question },
      });
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: result.answer, results: result.results || [] },
      ]);
    } catch (requestError) {
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: `I could not process that question: ${requestError.message}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle title="AI Assistant & NLP">
        <span className={`badge ${health?.ok
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
          NLP {health?.ok ? 'online' : 'offline'}
        </span>
      </PageTitle>
      {health && !health.ok && <Alert>{health.detail}</Alert>}

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card">
          <div className="mb-3 flex items-center gap-2">
            <div className="rounded-lg bg-indigo-100 p-2 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
              <WandSparkles size={19} />
            </div>
            <div>
              <h2 className="font-semibold">Smart Assignment Generator</h2>
              <p className="text-xs text-slate-500">Write an assignment in normal English.</p>
            </div>
          </div>
          <form onSubmit={parseAssignment} className="space-y-3">
            <Field label="Assignment instruction">
              <textarea
                className="input min-h-24"
                value={sentence}
                onChange={(event) => setSentence(event.target.value)}
                placeholder="Assign Irfan to Outfitters Blue Area tomorrow at 10 AM."
                required
                minLength={5}
                maxLength={2000}
              />
            </Field>
            <button className="btn-primary w-full" disabled={parsing || !sentence.trim()}>
              <Sparkles size={16} /> {parsing ? 'Understanding sentence…' : 'Extract assignment details'}
            </button>
          </form>
          <Alert>{error}</Alert>
          <Alert kind="warn">{notice}</Alert>
          {parsed && (
            <div className="mt-4 space-y-3 rounded-xl border border-indigo-200 p-3 dark:border-indigo-900">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">Review extracted details</h3>
                <span className="badge bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
                  Admin confirmation required
                </span>
              </div>
              <p className="text-xs text-slate-500">Nothing is saved until you confirm.</p>
              <Field label="Auditor">
                <select className="input" value={parsed.auditor} onChange={updateParsed('auditor')}>
                  <option value="">Select auditor</option>
                  {(auditors || []).filter((auditor) => auditor.active).map((auditor) => (
                    <option key={auditor.id} value={auditor.id}>{auditor.name}</option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Brand"><input className="input" value={parsed.brand} onChange={updateParsed('brand')} /></Field>
                <Field label="Location"><input className="input" value={parsed.location} onChange={updateParsed('location')} /></Field>
                <Field label="Date"><input className="input" type="date" value={parsed.date} onChange={updateParsed('date')} /></Field>
                <Field label="Time"><input className="input" type="time" value={parsed.time} onChange={updateParsed('time')} /></Field>
              </div>
              <Field label="Task type / notes">
                <input className="input" value={parsed.taskType} onChange={updateParsed('taskType')} />
              </Field>
              <button className="btn-green w-full" disabled={saving} onClick={saveAssignment}>
                {saving ? 'Saving…' : 'Confirm and save assignment'}
              </button>
            </div>
          )}
        </section>

        <section className="card flex min-h-[520px] flex-col">
          <div className="mb-3 flex items-center gap-2">
            <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              <Bot size={19} />
            </div>
            <div>
              <h2 className="font-semibold">NLP Admin Chatbot</h2>
              <p className="text-xs text-slate-500">Answers use live MongoDB assignment records.</p>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[95%] rounded-xl p-3 text-sm ${
                  message.role === 'user'
                    ? 'ml-auto bg-indigo-600 text-white'
                    : 'mr-auto border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                <p className="whitespace-pre-wrap">{message.text}</p>
                {message.results?.length > 0 && (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr>
                          <th className="pb-1 text-left">Auditor</th>
                          <th className="pb-1 text-left">Date</th>
                          <th className="pb-1 text-left">Location</th>
                          <th className="pb-1 text-left">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {message.results.map((result) => (
                          <tr key={result.id} className="border-t border-slate-200 dark:border-slate-700">
                            <td className="py-1 pr-2">{result.auditor}</td>
                            <td className="py-1 pr-2">{result.date} {result.time}</td>
                            <td className="py-1 pr-2">{result.brand} / {result.location}</td>
                            <td className="py-1"><StatusBadge status={result.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
            {chatLoading && <div className="text-xs text-slate-500">Searching database…</div>}
          </div>
          <form onSubmit={ask} className="mt-3 flex gap-2">
            <input
              className="input min-w-0 flex-1"
              value={chatQuestion}
              onChange={(event) => setChatQuestion(event.target.value)}
              placeholder="Ask about assignments…"
              maxLength={1000}
            />
            <button className="btn-primary" disabled={chatLoading || !chatQuestion.trim()} aria-label="Send question">
              <Send size={16} />
            </button>
          </form>
          <p className="mt-2 text-[11px] text-slate-500">
            Try: “Show pending assignments” or “How many auditors are assigned today?”
          </p>
        </section>
      </div>
    </div>
  );
}

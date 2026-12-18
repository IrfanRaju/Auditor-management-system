// WhatsApp Cloud API (Meta) service + message builders.

function normalizePhone(input) {
  let d = String(input || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '92' + d.slice(1); // Pakistan local format 03xx...
  else if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return d;
}

const isConfigured = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

function status() {
  return {
    configured: isConfigured(),
    mode: process.env.WHATSAPP_TEMPLATE_NAME ? 'template' : 'text',
    templateName: process.env.WHATSAPP_TEMPLATE_NAME || '',
    extraRecipient: normalizePhone(process.env.WHATSAPP_RECIPIENT),
  };
}

async function sendMessage(to, text) {
  const phone = normalizePhone(to);
  if (!phone) return { to, ok: false, detail: 'No phone number' };
  if (!isConfigured()) return { to: phone, ok: false, detail: 'WhatsApp API is not configured (set WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID)' };

  const version = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const url = `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const template = process.env.WHATSAPP_TEMPLATE_NAME;
  const body = template
    ? {
        messaging_product: 'whatsapp',
        to: phone,
        type: 'template',
        template: {
          name: template,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
          // Template variables cannot contain newlines, so flatten the message.
          components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\s*\n+\s*/g, ' | ').slice(0, 1000) }] }],
        },
      }
    : { messaging_product: 'whatsapp', to: phone, type: 'text', text: { body: text, preview_url: false } };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { to: phone, ok: false, detail: data?.error?.message || `HTTP ${res.status}` };
    return { to: phone, ok: true, detail: data?.messages?.[0]?.id || 'sent' };
  } catch (e) {
    return { to: phone, ok: false, detail: e.message };
  }
}

// Send to each distinct recipient individually.
async function sendToMany(numbers, text) {
  const unique = [...new Set(numbers.map(normalizePhone).filter(Boolean))];
  if (!unique.length) return [{ to: '', ok: false, detail: 'No recipients with a phone number' }];
  return Promise.all(unique.map((n) => sendMessage(n, text)));
}

const label = { created: 'New assignment', updated: 'Assignment updated', cancelled: 'Assignment CANCELLED' };

function assignmentMessage(a, auditorName, action = 'created') {
  return [
    `${label[action] || 'Assignment'}`,
    `Auditor: ${auditorName}`,
    `Brand: ${a.brand}`,
    `Location: ${a.location}`,
    `Date: ${a.date}${a.time ? '  Time: ' + a.time : ''}`,
    `Status: ${a.status}`,
    a.notes ? `Notes: ${a.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

function reportMessage(r, auditorName) {
  return [
    'Daily scanning report',
    `Auditor: ${auditorName}`,
    `Date: ${r.date}`,
    `Products scanned: ${r.productsScanned}`,
    r.brand ? `Brand: ${r.brand}` : null,
    r.location ? `Location: ${r.location}` : null,
    r.notes ? `Notes: ${r.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

// Notify the auditor + optional supervisor number about an assignment change.
async function notifyAssignment(assignment, auditor, action) {
  const text = assignmentMessage(assignment, auditor.name, action);
  const results = await sendToMany([auditor.phone, process.env.WHATSAPP_RECIPIENT], text);
  const ok = results.some((r) => r.ok);
  const detail = results.map((r) => `${r.to || '-'}: ${r.ok ? 'sent' : r.detail}`).join('; ');
  return { ok, detail, results, text };
}

module.exports = { normalizePhone, status, sendMessage, sendToMany, assignmentMessage, reportMessage, notifyAssignment };

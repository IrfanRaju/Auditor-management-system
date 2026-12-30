function normalize(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findAuditor(text, auditors) {
  for (const auditor of [...auditors].sort((a, b) => String(b.name).length - String(a.name).length)) {
    const parts = String(auditor.name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) continue;
    const pattern = new RegExp(
      `(?<![A-Za-z0-9-])${parts.map(escapeRegExp).join('[\\s-]+')}(?![A-Za-z0-9-])`,
      'i',
    );
    if (pattern.test(text)) return auditor;
  }
  return null;
}

function formatDate(value) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function parseDate(text) {
  const lowered = text.toLowerCase();
  const today = new Date();
  if (/\bday after tomorrow\b/.test(lowered)) {
    today.setDate(today.getDate() + 2);
    return formatDate(today);
  }
  if (/\btomorrow\b/.test(lowered)) {
    today.setDate(today.getDate() + 1);
    return formatDate(today);
  }
  if (/\btoday\b/.test(lowered)) return formatDate(today);

  const iso = lowered.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const numeric = lowered.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (!numeric) return null;
  const first = Number(numeric[1]);
  const second = Number(numeric[2]);
  const year = Number(numeric[3]);
  const month = first > 12 ? second : first;
  const day = first > 12 ? first : second;
  return validDate(year, month, day);
}

function validDate(year, month, day) {
  const value = new Date(year, month - 1, day);
  if (value.getFullYear() !== year || value.getMonth() !== month - 1 || value.getDate() !== day) return null;
  return formatDate(value);
}

function parseTime(text) {
  const meridiem = text.match(/\b(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (meridiem) {
    let hour = Number(meridiem[1]);
    const minute = Number(meridiem[2] || 0);
    if (hour < 1 || hour > 12 || minute > 59) return null;
    hour = (hour % 12) + (meridiem[3].toLowerCase() === 'pm' ? 12 : 0);
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  const twentyFourHour = text.match(/\b(?:at\s*)?([01]?\d|2[0-3]):([0-5]\d)\b/i);
  return twentyFourHour
    ? `${String(Number(twentyFourHour[1])).padStart(2, '0')}:${twentyFourHour[2]}`
    : null;
}

function extractAssignment(text, auditors) {
  const auditor = findAuditor(text, auditors);
  const locationMatch = text.match(
    /\b(?:to|at|in)\s+(.+?)(?=\s+(?:today|tomorrow|day\s+after\s+tomorrow|on\s+\d|at\s+\d|for\s+(?:a\s+)?(?:store|shop|branch|audit))\b|[,.]|$)/i,
  );
  const location = locationMatch ? locationMatch[1].trim().replace(/^[\s,.-]+|[\s,.-]+$/g, '') : '';
  const brand = location.split(/\s+/)[0] || '';
  let taskType = 'Store Auditing';
  if (/\b(inventory|stock)\b/i.test(text)) taskType = 'Inventory Audit';
  else if (/\b(visit|inspection)\b/i.test(text)) taskType = 'Store Visit';

  const date = parseDate(text);
  const time = parseTime(text);
  return {
    auditor: auditor ? { id: String(auditor.id || auditor._id), name: auditor.name } : null,
    brand,
    location,
    date,
    time,
    taskType,
    confidence: {
      auditor: auditor ? 0.98 : 0,
      location: location ? 0.55 : 0,
      date: date ? 0.95 : 0,
      time: time ? 0.95 : 0,
    },
    needsReview: !Boolean(auditor && location && date && time),
  };
}

function classifyQuestion(question) {
  const normalized = normalize(question);
  let intent = 'help';
  if (normalized.includes('history') || normalized.includes('past assignment')) intent = 'auditor_history';
  else if (['pending', 'incomplete', 'not completed'].some((term) => normalized.includes(term))) intent = 'pending_assignments';
  else if (['completed', 'finished', 'done', 'complete'].some((term) => normalized.includes(term))) intent = 'completed_assignments';
  else if (normalized.includes('tomorrow') || normalized.includes('next day')) intent = 'tomorrow_assignments';
  else if (normalized.includes('today') && normalized.includes('how many auditors')) intent = 'today_auditors';
  else if (normalized.includes('today') || normalized.includes('assigned today')) intent = 'today_assignments';
  else if (normalized.includes('assignment')) intent = 'all_assignments';

  const nameMatch = intent === 'auditor_history'
    ? String(question).match(/\b(?:for|of|show)\s+(.+?)\s+(?:assignment|history|work)\b/i)
    : null;
  const auditorName = nameMatch
    ? nameMatch[1].trim().replace(/['’]s$/i, '').trim()
    : null;
  return { intent, auditorName };
}

module.exports = { classifyQuestion, extractAssignment };

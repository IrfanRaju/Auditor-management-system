const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyQuestion, extractAssignment } = require('../src/services/nlpRules');

test('classifies common assignment questions', () => {
  assert.equal(classifyQuestion('How many auditors are assigned today?').intent, 'today_auditors');
  assert.equal(classifyQuestion('Show all pending assignments').intent, 'pending_assignments');
});

test('extracts assignment details and matches a full hyphenated auditor name', () => {
  const result = extractAssignment(
    'Imran-Ali goes to giga mal, at 9:30 date 31/12/2026',
    [
      { id: 'auditor-ali', name: 'Ali' },
      { id: 'auditor-imran', name: 'Imran Ali' },
    ],
  );

  assert.deepEqual(result.auditor, { id: 'auditor-imran', name: 'Imran Ali' });
  assert.equal(result.brand, 'giga');
  assert.equal(result.location, 'giga mal');
  assert.equal(result.date, '2026-12-31');
  assert.equal(result.time, '09:30');
});

// Lightweight verification of the PURE logic layers (no browser, no Trello).
// Run: node tests/run.mjs   (exit code 1 on any failure)

import assert from 'node:assert/strict';
import { isoWeekKey, isoWeekStart } from '../js/utils/datetime.js';
import { parseDurationToMinutes, formatMinutes, minutesToHours } from '../js/utils/format.js';
import { buildWeeklyReport } from '../js/services/reporting.js';
import { updateEntry } from '../js/services/entries.js';
import { validateEntry } from '../js/types/contracts.js';
import { serializedLength, isNearBudget, writeEntries } from '../js/api/storage.js';

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---- ISO week (anchored on well-known ISO-8601 facts) ----
test('isoWeekKey: 2026-01-01 (Thu) is 2026-W01', () => {
  assert.equal(isoWeekKey('2026-01-01'), '2026-W01');
});
test('isoWeekKey: 2025-12-29 (Mon) belongs to 2026-W01', () => {
  assert.equal(isoWeekKey('2025-12-29'), '2026-W01');
});
test('isoWeekKey: 2025-12-28 (Sun) is 2025-W52', () => {
  assert.equal(isoWeekKey('2025-12-28'), '2025-W52');
});
test('isoWeekStart: Monday of week containing 2026-06-10 (Wed) is 2026-06-08', () => {
  assert.equal(isoWeekStart('2026-06-10'), '2026-06-08');
});
test('isoWeekKey: every day Mon..Sun of one week shares a key', () => {
  const keys = ['2026-06-08', '2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14'].map(isoWeekKey);
  assert.equal(new Set(keys).size, 1);
});

// ---- duration parsing ----
test('parseDurationToMinutes: decimal hours', () => assert.equal(parseDurationToMinutes('1.5'), 90));
test('parseDurationToMinutes: H:MM', () => assert.equal(parseDurationToMinutes('1:30'), 90));
test('parseDurationToMinutes: minutes', () => assert.equal(parseDurationToMinutes('90m'), 90));
test('parseDurationToMinutes: 2h', () => assert.equal(parseDurationToMinutes('2h'), 120));
test('parseDurationToMinutes: 1h30', () => assert.equal(parseDurationToMinutes('1h30'), 90));
test('parseDurationToMinutes: 1h30m', () => assert.equal(parseDurationToMinutes('1h30m'), 90));
test('parseDurationToMinutes: garbage -> null', () => assert.equal(parseDurationToMinutes('abc'), null));
test('parseDurationToMinutes: zero -> null', () => assert.equal(parseDurationToMinutes('0'), null));
test('parseDurationToMinutes: negative -> null', () => assert.equal(parseDurationToMinutes('-1'), null));
test('formatMinutes', () => {
  assert.equal(formatMinutes(90), '1h 30m');
  assert.equal(formatMinutes(120), '2h');
  assert.equal(formatMinutes(45), '45m');
});
test('minutesToHours', () => assert.equal(minutesToHours(90), 1.5));

// ---- entry validation ----
test('validateEntry: rejects bad date', () => {
  assert.equal(validateEntry({ date: '6/9/26', minutes: 60, desc: 'x', memberId: 'm' }).ok, false);
});
test('validateEntry: rejects zero minutes', () => {
  assert.equal(validateEntry({ date: '2026-06-09', minutes: 0, desc: 'x', memberId: 'm' }).ok, false);
});
test('validateEntry: rejects empty desc', () => {
  assert.equal(validateEntry({ date: '2026-06-09', minutes: 60, desc: '  ', memberId: 'm' }).ok, false);
});
test('validateEntry: accepts good entry', () => {
  assert.equal(validateEntry({ date: '2026-06-09', minutes: 60, desc: 'Site walk', memberId: 'm' }).ok, true);
});

// ---- reporting aggregation ----
test('buildWeeklyReport: aggregates by week x card and totals', () => {
  const data = [
    { card: { id: 'c1', name: 'North Wing' }, entries: [
      { id: '1', date: '2026-06-09', minutes: 120, desc: '', memberId: 'me' }, // 2026-W24
      { id: '2', date: '2026-06-16', minutes: 60, desc: '', memberId: 'me' },  // 2026-W25
    ]},
    { card: { id: 'c2', name: 'Punch List' }, entries: [
      { id: '3', date: '2026-06-10', minutes: 30, desc: '', memberId: 'me' },  // 2026-W24
      { id: '4', date: '2026-06-11', minutes: 90, desc: '', memberId: 'bob' }, // 2026-W24, other member
    ]},
  ];
  const r = buildWeeklyReport(data, { memberId: 'me' });
  assert.deepEqual(r.weeks, ['2026-W24', '2026-W25']);
  assert.equal(r.grandTotalHours, 3.5); // 2 + 0.5 + 1 (bob excluded)
  // North Wing should be the largest series (2.0h + 1.0h)
  assert.equal(r.series[0].label, 'North Wing');
  assert.deepEqual(r.series[0].data, [2, 1]);
  // weekTotals = [North 2 + Punch 0.5, North 1] = [2.5, 1]
  assert.deepEqual(r.weekTotals, [2.5, 1]);
});
test('buildWeeklyReport: Everyone scope includes all members', () => {
  const data = [
    { card: { id: 'c1', name: 'A' }, entries: [
      { id: '1', date: '2026-06-09', minutes: 60, desc: '', memberId: 'me' },
      { id: '2', date: '2026-06-09', minutes: 60, desc: '', memberId: 'bob' },
    ]},
  ];
  const r = buildWeeklyReport(data, {});
  assert.equal(r.grandTotalHours, 2);
});
test('buildWeeklyReport: empty input is safe', () => {
  const r = buildWeeklyReport([], {});
  assert.deepEqual(r.weeks, []);
  assert.equal(r.grandTotalHours, 0);
});

// ---- storage budget guard ----
test('serializedLength grows with entries', () => {
  const one = [{ id: 'a', date: '2026-06-09', minutes: 60, desc: 'x', memberId: 'm' }];
  const two = [...one, { id: 'b', date: '2026-06-09', minutes: 60, desc: 'y', memberId: 'm' }];
  assert.ok(serializedLength(two) > serializedLength(one));
});
test('writeEntries throws over the 4096 budget instead of silently truncating', async () => {
  // Build enough entries to exceed 4096 chars.
  const big = Array.from({ length: 60 }, (_, i) => ({
    id: 'id' + i, date: '2026-06-09', minutes: 90,
    desc: 'Reviewed shop drawings and coordinated with the field crew on layout',
    memberId: '5f3aa1bc9d2e4f0011223344',
  }));
  assert.ok(serializedLength(big) > 4096, 'fixture should exceed budget');
  let threw = false;
  const fakeT = { set: async () => { throw new Error('t.set should NOT be called when over budget'); } };
  try { await writeEntries(fakeT, big); } catch (e) { threw = /storage limit/i.test(e.message); }
  assert.ok(threw, 'expected a friendly budget error before any t.set call');
});
test('writeEntries calls t.set when under budget', async () => {
  let called = false;
  const fakeT = { set: async () => { called = true; } };
  await writeEntries(fakeT, [{ id: 'a', date: '2026-06-09', minutes: 60, desc: 'ok', memberId: 'm' }]);
  assert.ok(called);
});
test('isNearBudget false for a small list', () => {
  assert.equal(isNearBudget([{ id: 'a', date: '2026-06-09', minutes: 60, desc: 'x', memberId: 'm' }]), false);
});

// ---- updateEntry ----
test('updateEntry edits date/minutes/desc but preserves id and author', async () => {
  let blob = [{ i: 'a1', d: '2026-06-09', m: 60, s: 'old note', u: 'member-me' }];
  const fakeT = { get: async () => blob, set: async (_s, _v, _k, val) => { blob = val; } };
  const res = await updateEntry(fakeT, 'a1', { date: '2026-06-10', minutes: 90, desc: 'new note' });
  const e = res.entries[0];
  assert.equal(e.id, 'a1');
  assert.equal(e.memberId, 'member-me'); // author unchanged
  assert.equal(e.date, '2026-06-10');
  assert.equal(e.minutes, 90);
  assert.equal(e.desc, 'new note');
});
test('updateEntry trims description', async () => {
  let blob = [{ i: 'a1', d: '2026-06-09', m: 60, s: 'x', u: 'm' }];
  const fakeT = { get: async () => blob, set: async (_s, _v, _k, val) => { blob = val; } };
  const res = await updateEntry(fakeT, 'a1', { desc: '   padded   ' });
  assert.equal(res.entries[0].desc, 'padded');
});
test('updateEntry rejects invalid patch (zero minutes)', async () => {
  let blob = [{ i: 'a1', d: '2026-06-09', m: 60, s: 'x', u: 'm' }];
  const fakeT = { get: async () => blob, set: async (_s, _v, _k, val) => { blob = val; } };
  let threw = false;
  try { await updateEntry(fakeT, 'a1', { minutes: 0 }); } catch { threw = true; }
  assert.ok(threw, 'expected validation error for zero minutes');
});
test('updateEntry throws when id is missing', async () => {
  const fakeT = { get: async () => [], set: async () => {} };
  let threw = false;
  try { await updateEntry(fakeT, 'nope', { minutes: 30 }); } catch { threw = true; }
  assert.ok(threw);
});

// ---- runner ----
const run = async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('  PASS', name); }
    catch (e) { console.error('  FAIL', name, '\n        ', e.message); }
  }
  console.log(`\n${passed}/${tests.length} passed`);
  if (passed !== tests.length) process.exit(1);
};
run();

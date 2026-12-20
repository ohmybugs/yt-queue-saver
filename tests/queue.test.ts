import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { idsToRestore, lostQueueFor, upsertQueue, type SavedQueue } from '../src/queue.ts';

const queue = (id: string, ids: string[], current = 0, extra: Partial<SavedQueue> = {}): SavedQueue => ({
  id,
  items: ids.map(v => ({ id: v, title: v, channel: 'c' })),
  current,
  savedAt: 1000,
  ...extra,
});

test('upsert replaces by id, puts newest first and keeps five', () => {
  const old = [1, 2, 3, 4, 5].map(n => queue(`q${n}`, ['a']));
  assert.deepEqual(upsertQueue(old, queue('q3', ['b'])).map(q => q.id), ['q3', 'q1', 'q2', 'q4', 'q5']);
  assert.equal(upsertQueue(old, queue('q6', ['c'])).length, 5);
});

test('restores what came after the playing video', () => {
  assert.deepEqual(idsToRestore(queue('q', ['a', 'b', 'c', 'd']), 'b'), ['c', 'd']);
});

test('restores from the saved position when playing something else', () => {
  assert.deepEqual(idsToRestore(queue('q', ['a', 'b', 'c'], 1), 'x'), ['b', 'c']);
});

test('offers only recent, undismissed queues containing the playing video', () => {
  const now = 2000;
  const fresh = queue('fresh', ['a', 'b']);
  assert.equal(lostQueueFor([fresh], 'a', now), fresh);
  assert.equal(lostQueueFor([fresh], 'b', now), undefined);
  assert.equal(lostQueueFor([{ ...fresh, dismissed: true }], 'a', now), undefined);
  assert.equal(lostQueueFor([fresh], 'a', now + 25 * 3600 * 1000), undefined);
});

test('every locale has the same messages', () => {
  const keys = (locale: string): string[] => Object.keys(JSON.parse(
    readFileSync(new URL(`../_locales/${locale}/messages.json`, import.meta.url), 'utf8'),
  ) as object).sort();
  assert.deepEqual(keys('it'), keys('en'));
});

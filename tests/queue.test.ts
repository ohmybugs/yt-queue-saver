import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  dayGroup,
  groupQueues,
  idsToRestore,
  isNewQueue,
  lostQueueFor,
  type SavedQueue,
  toSavedQueue,
  upsertQueue,
} from '../src/queue.ts';

const queue = (
  id: string,
  ids: string[],
  current = 0,
  extra: Partial<SavedQueue> = {},
): SavedQueue => ({
  id,
  items: ids.map((v) => ({ id: v, title: v, channel: 'c' })),
  current,
  savedAt: 1000,
  ...extra,
});

test('upsert replaces by id, puts newest first and keeps five', () => {
  const old = [1, 2, 3, 4, 5].map((n) => queue(`q${n}`, [`v${n}`]));
  assert.deepEqual(
    upsertQueue(old, queue('q3', ['b'])).map((q) => q.id),
    ['q3', 'q1', 'q2', 'q4', 'q5'],
  );
  assert.equal(upsertQueue(old, queue('q6', ['c'])).length, 5);
});

test('upsert keeps pinned queues past the limit and their pin', () => {
  const old = [
    queue('p', ['a'], 0, { pinned: true }),
    ...[1, 2, 3, 4, 5].map((n) => queue(`q${n}`, [`v${n}`])),
  ];
  assert.deepEqual(
    upsertQueue(old, queue('new', ['z'])).map((q) => q.id),
    ['new', 'p', 'q1', 'q2', 'q3', 'q4'],
  );
  assert.equal(
    upsertQueue(old, queue('p', ['a', 'b'])).find((q) => q.id === 'p')?.pinned,
    true,
  );
});

test('upsert drops an older copy with the same videos', () => {
  const old = [queue('q1', ['a', 'b'], 1), queue('q2', ['a'])];
  assert.deepEqual(
    upsertQueue(old, queue('q3', ['a', 'b'], 0)).map((q) => q.id),
    ['q3', 'q2'],
  );
});

test('restores what came after the playing video', () => {
  assert.deepEqual(idsToRestore(queue('q', ['a', 'b', 'c', 'd']), 'b'), [
    'c',
    'd',
  ]);
});

test('restores from the saved position when playing something else', () => {
  assert.deepEqual(idsToRestore(queue('q', ['a', 'b', 'c'], 1), 'x'), [
    'b',
    'c',
  ]);
});

test('offers only recent, undismissed queues containing the playing video', () => {
  const now = 2000;
  const fresh = queue('fresh', ['a', 'b']);
  assert.equal(lostQueueFor([fresh], 'a', now), fresh);
  assert.equal(lostQueueFor([fresh], 'b', now), undefined);
  assert.equal(
    lostQueueFor([{ ...fresh, dismissed: true }], 'a', now),
    undefined,
  );
  assert.equal(lostQueueFor([fresh], 'a', now + 25 * 3600 * 1000), undefined);
});

test('names the playing video from the player, others from the page, then earlier saves', () => {
  const live = {
    ids: ['a', 'b', 'c', 'd'],
    current: 0,
    title: 'A',
    channel: 'Ch',
  };
  const older = queue('old', ['c']);
  const page = (id: string) =>
    id === 'b' ? { id, title: 'B', channel: '' } : null;
  const saved = toSavedQueue(live, 'k', [older], page, 5);
  assert.deepEqual(
    saved.items.map((i) => i.title),
    ['A', 'B', 'c', ''],
  );
  assert.equal(saved.id, 'k');
  assert.equal(saved.savedAt, 5);
});

test('a queue is new only when it shares no video with the previous one', () => {
  assert.equal(isNewQueue([], ['a']), false);
  assert.equal(isNewQueue(['a', 'b'], ['b', 'c']), false);
  assert.equal(isNewQueue(['a', 'b'], ['c']), true);
});

test('every locale has the same messages', () => {
  const keys = (locale: string): string[] =>
    Object.keys(
      JSON.parse(
        readFileSync(
          new URL(`../_locales/${locale}/messages.json`, import.meta.url),
          'utf8',
        ),
      ) as object,
    ).sort();
  assert.deepEqual(keys('it'), keys('en'));
});

test('groups saved queues by calendar day', () => {
  const now = new Date(2026, 11, 20, 0, 30).getTime();
  const at = (d: number, h: number): number =>
    new Date(2026, 11, d, h).getTime();
  assert.equal(dayGroup(at(20, 0), now), 'today');
  assert.equal(dayGroup(at(19, 23), now), 'yesterday');
  assert.equal(dayGroup(at(14, 12), now), 'thisWeek');
  assert.equal(dayGroup(at(13, 12), now), 'older');
});

test('groups pinned queues first, then by day', () => {
  const now = new Date(2026, 11, 20, 12).getTime();
  const saved = [
    queue('a', ['a'], 0, { savedAt: now }),
    queue('b', ['b'], 0, { savedAt: now - 86_400_000 }),
    queue('p', ['p'], 0, { savedAt: now, pinned: true }),
  ];
  assert.deepEqual(
    groupQueues(saved, now).map(([g, qs]) => [g, qs.map((q) => q.id)]),
    [
      ['pinned', ['p']],
      ['today', ['a']],
      ['yesterday', ['b']],
    ],
  );
});

export interface QueueItem {
  id: string;
  title: string;
  channel: string;
}

export interface SavedQueue {
  /** Our own key: YouTube gives a queue no id until its panel is opened. */
  id: string;
  current: number;
  items: QueueItem[];
  savedAt: number;
  dismissed?: boolean;
  /** Kept past the saved queues limit. */
  pinned?: boolean;
}

/** The queue as YouTube's player reports it. */
export interface LiveQueue {
  ids: string[];
  current: number;
  /** Title and channel of the playing video, the only ones the player knows. */
  title: string;
  channel: string;
}

/** Content script ⇄ page world messages, sent with window.postMessage. */
export type PageMessage =
  | { yqs: 'queue'; queue: LiveQueue | null }
  | { yqs: 'restore'; ids: string[]; playAt?: number }
  | { yqs: 'restored'; ok: boolean; queue: LiveQueue | null };

/** Popup → content script message. */
export interface RestoreRequest {
  restore: string;
  /** Also re-add the videos watched before the one that was playing. */
  fromStart?: boolean;
}

/** Popup → content script: which saved queue plays in the tab, if any. */
export interface PlayingRequest {
  playing: true;
}

/** Content script → service worker: open the popup. */
export interface ManageRequest {
  manage: true;
}

export const STORAGE_KEY = 'queues';
export const VIDEO_ID = /^[\w-]{11}$/;
const MAX_QUEUES = 5;
const BANNER_MAX_AGE = 24 * 60 * 60 * 1000;

export type DayGroup = 'today' | 'yesterday' | 'thisWeek' | 'older';

// Calendar days in local time, so "yesterday" starts at midnight.
const dayNumber = (ms: number): number => {
  const d = new Date(ms);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
};

export function dayGroup(savedAt: number, now: number): DayGroup {
  const days = dayNumber(now) - dayNumber(savedAt);
  return days <= 0
    ? 'today'
    : days === 1
      ? 'yesterday'
      : days < 7
        ? 'thisWeek'
        : 'older';
}

export type QueueGroup = DayGroup | 'pinned';

// Pinned queues first, then the others by day, newest first as saved.
export function groupQueues(
  queues: SavedQueue[],
  now: number,
): [QueueGroup, SavedQueue[]][] {
  const groups = new Map<QueueGroup, SavedQueue[]>();
  for (const q of [
    ...queues.filter((q) => q.pinned),
    ...queues.filter((q) => !q.pinned),
  ]) {
    const group = q.pinned ? 'pinned' : dayGroup(q.savedAt, now);
    groups.set(group, [...(groups.get(group) ?? []), q]);
  }
  return [...groups];
}

const sameVideos = (a: SavedQueue, b: SavedQueue): boolean =>
  a.items.length === b.items.length &&
  a.items.every((item, i) => item.id === b.items[i]?.id);

// A copy with the same videos is a queue already restored: keep only the
// newest, pinned if the copy was. Pinned queues don't count for the limit.
export function upsertQueue(
  queues: SavedQueue[],
  queue: SavedQueue,
): SavedQueue[] {
  const replaced = queues.filter(
    (q) => q.id === queue.id || sameVideos(q, queue),
  );
  const saved = replaced.some((q) => q.pinned)
    ? { ...queue, pinned: true }
    : queue;
  let unpinned = saved.pinned ? 0 : 1;
  const rest = queues.filter(
    (q) => !replaced.includes(q) && (q.pinned || ++unpinned <= MAX_QUEUES),
  );
  return [saved, ...rest];
}

// The playing video stays where it is: only what came after it is re-added.
export function idsToRestore(
  queue: SavedQueue,
  playingId: string | null,
): string[] {
  const ids = queue.items.map((i) => i.id);
  const at = playingId ? ids.indexOf(playingId) : -1;
  if (at >= 0) return ids.slice(at + 1);
  return ids.slice(queue.current).filter((id) => id !== playingId);
}

export function lostQueueFor(
  queues: SavedQueue[],
  playingId: string,
  now: number,
): SavedQueue | undefined {
  return queues.find(
    (q) =>
      !q.dismissed &&
      now - q.savedAt < BANNER_MAX_AGE &&
      q.items.some((i) => i.id === playingId) &&
      idsToRestore(q, playingId).length > 0,
  );
}

// The player only names the playing video: the rest come from the page,
// then from earlier saves.
export function toSavedQueue(
  live: LiveQueue,
  id: string,
  saved: SavedQueue[],
  fromPage: (videoId: string) => QueueItem | null,
  now: number,
): SavedQueue {
  const known = new Map(
    [...saved]
      .reverse()
      .flatMap((q) => q.items)
      .map((i) => [i.id, i]),
  );
  const items = live.ids.map((videoId, i): QueueItem => {
    if (i === live.current && live.title)
      return { id: videoId, title: live.title, channel: live.channel };
    return (
      fromPage(videoId) ??
      known.get(videoId) ?? { id: videoId, title: '', channel: '' }
    );
  });
  return { id, current: live.current, items, savedAt: now };
}

// A queue sharing no video with the previous one is a new queue, not an edit.
export const isNewQueue = (previous: string[], next: string[]): boolean =>
  previous.length > 0 && !next.some((id) => previous.includes(id));

export function isPageMessage(data: unknown): data is PageMessage {
  return typeof data === 'object' && data !== null && 'yqs' in data;
}

export interface Settings {
  showButton: boolean;
  /** Re-add the whole queue, or only what came after the playing video. */
  restore: 'full' | 'remaining';
}

/** full: whole queue, resuming where it was; fromStart: whole queue, from the first video. */
export type RestoreMode = Settings['restore'] | 'fromStart';

export const restoreMode = (
  fromStart: boolean,
  settings: Settings,
): RestoreMode => (fromStart ? 'fromStart' : settings.restore);

// YouTube starts a queue at the playing video: a whole queue has to be
// rebuilt from its first one, the content script picks up the hash.
export function restoreLink(
  queue: SavedQueue,
  mode: RestoreMode,
): string | null {
  const start =
    mode === 'remaining'
      ? (queue.items[queue.current] ?? queue.items[0])
      : queue.items[0];
  return start ? `/watch?v=${start.id}#yqs=${queue.id}&mode=${mode}` : null;
}

export const isRestoreMode = (value: unknown): value is RestoreMode =>
  value === 'full' || value === 'remaining' || value === 'fromStart';

export const SETTINGS_KEY = 'settings';
const DEFAULT_SETTINGS: Settings = { showButton: true, restore: 'full' };

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  return {
    ...DEFAULT_SETTINGS,
    ...(stored[SETTINGS_KEY] as Partial<Settings> | undefined),
  };
}

export async function loadQueues(): Promise<SavedQueue[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const queues: unknown = stored[STORAGE_KEY];
  return Array.isArray(queues) ? (queues as SavedQueue[]) : [];
}

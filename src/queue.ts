export interface QueueItem {
  id: string;
  title: string;
  channel: string;
}

export interface SavedQueue {
  /** YouTube's queue playlist id, always starting with TLPQ. */
  id: string;
  current: number;
  items: QueueItem[];
  savedAt: number;
  dismissed?: boolean;
}

/** Content script ⇄ page world messages, sent with window.postMessage. */
export type PageMessage =
  | { yqs: 'restore'; ids: string[] }
  | { yqs: 'restored'; ok: boolean };

/** Popup → content script message. */
export interface RestoreRequest {
  restore: string;
}

export const STORAGE_KEY = 'queues';
export const VIDEO_ID = /^[\w-]{11}$/;
const MAX_QUEUES = 5;
const BANNER_MAX_AGE = 24 * 60 * 60 * 1000;

export function upsertQueue(queues: SavedQueue[], queue: SavedQueue): SavedQueue[] {
  return [queue, ...queues.filter(q => q.id !== queue.id)].slice(0, MAX_QUEUES);
}

// The playing video stays where it is: only what came after it is re-added.
export function idsToRestore(queue: SavedQueue, playingId: string | null): string[] {
  const ids = queue.items.map(i => i.id);
  const at = playingId ? ids.indexOf(playingId) : -1;
  if (at >= 0) return ids.slice(at + 1);
  return ids.slice(queue.current).filter(id => id !== playingId);
}

export function lostQueueFor(
  queues: SavedQueue[],
  playingId: string,
  now: number,
): SavedQueue | undefined {
  return queues.find(q => !q.dismissed
    && now - q.savedAt < BANNER_MAX_AGE
    && q.items.some(i => i.id === playingId)
    && idsToRestore(q, playingId).length > 0);
}

export function isPageMessage(data: unknown): data is PageMessage {
  return typeof data === 'object' && data !== null && 'yqs' in data;
}

export async function loadQueues(): Promise<SavedQueue[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const queues: unknown = stored[STORAGE_KEY];
  return Array.isArray(queues) ? queues as SavedQueue[] : [];
}

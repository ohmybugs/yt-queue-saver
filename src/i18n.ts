import type messages from '../_locales/en/messages.json';
import type { SavedQueue } from './queue.ts';

export type MessageKey = keyof typeof messages;

export const t = (key: MessageKey, ...subs: (string | number)[]): string =>
  chrome.i18n.getMessage(key, subs.map(String));

export const videoCount = (n: number): string => (n === 1 ? t('oneVideo') : t('videos', n));

// Position of the playing video, as YouTube's queue panel shows it.
export const queueMeta = (queue: SavedQueue): string => {
  const when = new Date(queue.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  return `${queue.current + 1}/${queue.items.length} · ${when}`;
};

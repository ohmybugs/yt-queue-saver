import type messages from '../_locales/en/messages.json';
import { dayGroup, type SavedQueue } from './queue.ts';

export type MessageKey = keyof typeof messages;

export const t = (key: MessageKey, ...subs: (string | number)[]): string =>
  chrome.i18n.getMessage(key, subs.map(String));

export const videoCount = (n: number): string => (n === 1 ? t('oneVideo') : t('videos', n));

const FORMATS: Record<ReturnType<typeof dayGroup>, Intl.DateTimeFormatOptions> = {
  today: { timeStyle: 'short' },
  yesterday: { timeStyle: 'short' },
  thisWeek: { weekday: 'short', hour: 'numeric', minute: '2-digit' },
  older: { day: 'numeric', month: 'short' },
};

// Position of the playing video, as YouTube's queue panel shows it, and a
// time as short as its day group allows.
export const queueMeta = (queue: SavedQueue, now = Date.now()): string => {
  const when = new Date(queue.savedAt).toLocaleString(undefined, FORMATS[dayGroup(queue.savedAt, now)]);
  return `${queue.current + 1}/${queue.items.length} · ${when}`;
};

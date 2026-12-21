import type messages from '../_locales/en/messages.json';
import { dayGroup, type SavedQueue } from './queue.ts';

export type MessageKey = keyof typeof messages;

export const t = (key: MessageKey, ...subs: (string | number)[]): string =>
  chrome.i18n.getMessage(key, subs.map(String));

export const videoCount = (n: number): string =>
  n === 1 ? t('oneVideo') : t('videos', n);

const FORMATS: Record<
  ReturnType<typeof dayGroup>,
  Intl.DateTimeFormatOptions
> = {
  today: { timeStyle: 'short' },
  yesterday: { timeStyle: 'short' },
  thisWeek: { weekday: 'short', hour: 'numeric', minute: '2-digit' },
  older: { day: 'numeric', month: 'short' },
};

// Position of the playing video, as YouTube's queue panel shows it, and a
// time as short as its day group allows. Outside a day group, from yesterday
// on the time needs its date.
export const queueMeta = (
  queue: SavedQueue,
  inDayGroup = true,
  now = Date.now(),
): string => {
  const day = dayGroup(queue.savedAt, now);
  const format =
    inDayGroup || day === 'today'
      ? FORMATS[day]
      : ({ ...FORMATS.older, hour: 'numeric', minute: '2-digit' } as const);
  const when = new Date(queue.savedAt).toLocaleString(undefined, format);
  return `${queue.current + 1}/${queue.items.length} · ${when}`;
};

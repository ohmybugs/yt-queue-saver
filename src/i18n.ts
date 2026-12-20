import type messages from '../_locales/en/messages.json';

export type MessageKey = keyof typeof messages;

export const t = (key: MessageKey, ...subs: (string | number)[]): string =>
  chrome.i18n.getMessage(key, subs.map(String));

export const videoCount = (n: number): string => (n === 1 ? t('oneVideo') : t('videos', n));

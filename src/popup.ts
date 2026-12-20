import {
  loadQueues, loadSettings, SETTINGS_KEY, STORAGE_KEY, type RestoreRequest, type SavedQueue, type Settings,
} from './queue.ts';
import { queueMeta, t } from './i18n.ts';

const SHOWN_TITLES = 3;

function find<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing ${selector}`);
  return el;
}

async function remove(id: string): Promise<void> {
  const queues = await loadQueues();
  await chrome.storage.local.set({ [STORAGE_KEY]: queues.filter(q => q.id !== id) });
  await render();
}

async function restore(queue: SavedQueue, fromStart: boolean): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const request: RestoreRequest = { restore: queue.id, fromStart };
  if (tab?.id !== undefined && tab.url?.startsWith('https://www.youtube.com/watch')) {
    try {
      await chrome.tabs.sendMessage(tab.id, request);
      window.close();
      return;
    } catch {
      // Tab opened before the extension was installed: no content script there.
    }
  }
  const start = queue.items[fromStart ? 0 : queue.current] ?? queue.items[0];
  if (!start) return;
  const hash = `yqs=${queue.id}${fromStart ? '&all' : ''}`;
  await chrome.tabs.create({ url: `https://www.youtube.com/watch?v=${start.id}#${hash}` });
  window.close();
}

function queueRow(template: HTMLTemplateElement, queue: SavedQueue): DocumentFragment {
  const row = template.content.cloneNode(true) as DocumentFragment;
  find(row, '.meta').textContent = queueMeta(queue);
  const titles = find(row, '.titles');
  for (const item of queue.items.slice(queue.current, queue.current + SHOWN_TITLES)) {
    const li = document.createElement('li');
    li.textContent = item.title || item.id;
    li.title = [item.title, item.channel].filter(Boolean).join(' — ');
    titles.append(li);
  }
  const del = find<HTMLButtonElement>(row, '[data-action="delete"]');
  del.textContent = t('delete');
  del.addEventListener('click', () => void remove(queue.id));
  const res = find<HTMLButtonElement>(row, '[data-action="restore"]');
  res.textContent = t('restore');
  res.addEventListener('click', () => void restore(queue, false));
  const all = find<HTMLButtonElement>(row, '[data-action="restore-all"]');
  all.textContent = t('restoreAll');
  all.hidden = queue.current === 0;
  all.addEventListener('click', () => void restore(queue, true));
  return row;
}

async function render(): Promise<void> {
  const queues = await loadQueues();
  const list = find<HTMLUListElement>(document, '#queues');
  const template = find<HTMLTemplateElement>(document, '#queue');
  list.replaceChildren(...queues.map(q => queueRow(template, q)));
  const empty = find<HTMLParagraphElement>(document, '#empty');
  empty.textContent = t('empty');
  empty.hidden = queues.length > 0;
}

document.documentElement.lang = chrome.i18n.getUILanguage();
find(document, '#heading').textContent = t('savedQueues');
find(document, '#show-button-label').textContent = t('showButton');
const showButton = find<HTMLInputElement>(document, '#show-button');
void loadSettings().then(settings => (showButton.checked = settings.showButton));
showButton.addEventListener('change', () => {
  const settings: Settings = { showButton: showButton.checked };
  void chrome.storage.local.set({ [SETTINGS_KEY]: settings });
});
void render();

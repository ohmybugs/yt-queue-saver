import { type MessageKey, queueMeta, t } from './i18n.ts';
import {
  groupQueues,
  loadQueues,
  loadSettings,
  type PlayingRequest,
  type RestoreRequest,
  restoreLink,
  restoreMode,
  type SavedQueue,
  SETTINGS_KEY,
  type Settings,
  STORAGE_KEY,
} from './queue.ts';

function find<T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string,
): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing ${selector}`);
  return el;
}

async function setPinned(id: string, pinned: boolean): Promise<void> {
  const queues = await loadQueues();
  const updated = queues.map((q) => {
    if (q.id !== id) return q;
    const { pinned: _, ...rest } = q;
    return pinned ? { ...rest, pinned } : rest;
  });
  await chrome.storage.local.set({ [STORAGE_KEY]: updated });
  await render();
}

// The queue playing in the active tab: restoring it would only duplicate it.
async function playingQueue(): Promise<string | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined || !tab.url?.startsWith('https://www.youtube.com/'))
    return null;
  const request: PlayingRequest = { playing: true };
  try {
    const id: unknown = await chrome.tabs.sendMessage(tab.id, request);
    return typeof id === 'string' ? id : null;
  } catch {
    return null;
  }
}

const playing = playingQueue();

const snackbar = find(document, '#snackbar');
const undo = find<HTMLButtonElement>(snackbar, '[data-action="undo"]');
let undoDelete: (() => Promise<void>) | null = null;
let snackbarTimer = 0;

// Deletes at once and offers Undo, instead of asking for confirmation.
async function remove(id: string): Promise<void> {
  const queues = await loadQueues();
  const at = queues.findIndex((q) => q.id === id);
  const queue = queues[at];
  if (!queue) return;
  await chrome.storage.local.set({
    [STORAGE_KEY]: queues.filter((q) => q.id !== id),
  });
  await render();
  undoDelete = async () => {
    const now = await loadQueues();
    now.splice(Math.min(at, now.length), 0, queue);
    await chrome.storage.local.set({ [STORAGE_KEY]: now });
    await render();
  };
  find(snackbar, 'span').textContent = t('deleted');
  snackbar.hidden = false;
  clearTimeout(snackbarTimer);
  snackbarTimer = window.setTimeout(() => (snackbar.hidden = true), 6000);
}

undo.addEventListener('click', () => {
  snackbar.hidden = true;
  void undoDelete?.();
  undoDelete = null;
});

async function restore(queue: SavedQueue, fromStart: boolean): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const request: RestoreRequest = { restore: queue.id, fromStart };
  if (
    tab?.id !== undefined &&
    tab.url?.startsWith('https://www.youtube.com/watch')
  ) {
    try {
      await chrome.tabs.sendMessage(tab.id, request);
      window.close();
      return;
    } catch {
      // Tab opened before the extension was installed: no content script there.
    }
  }
  const link = restoreLink(queue, restoreMode(fromStart, await loadSettings()));
  if (!link) return;
  await chrome.tabs.create({ url: `https://www.youtube.com${link}` });
  window.close();
}

const menu = find(document, '#menu');
const restoreAll = find<HTMLButtonElement>(menu, '[data-action="restore-all"]');
const del = find<HTMLButtonElement>(menu, '[data-action="delete"]');
const pin = find<HTMLButtonElement>(menu, '[data-action="pin"]');
let menuQueue: SavedQueue | null = null;
let menuAnchor: HTMLButtonElement | null = null;

function closeMenu(): void {
  menu.hidden = true;
  menuAnchor?.setAttribute('aria-expanded', 'false');
  menuAnchor?.focus();
  menuQueue = menuAnchor = null;
}

function openMenu(anchor: HTMLButtonElement, queue: SavedQueue): void {
  menuQueue = queue;
  menuAnchor = anchor;
  anchor.setAttribute('aria-expanded', 'true');
  restoreAll.hidden = queue.current === 0;
  pin.textContent = t(queue.pinned ? 'unpin' : 'pin');
  menu.hidden = false;
  // Below the button, or above it when the popup has no room left.
  const rect = anchor.getBoundingClientRect();
  const below =
    rect.bottom + menu.offsetHeight <= document.documentElement.clientHeight;
  menu.style.top = `${scrollY + (below ? rect.bottom : rect.top - menu.offsetHeight)}px`;
  menu.style.right = `${document.documentElement.clientWidth - rect.right}px`;
  menu
    .querySelector<HTMLButtonElement>('[role="menuitem"]:not([hidden])')
    ?.focus();
}

restoreAll.addEventListener('click', () => {
  if (menuQueue) void restore(menuQueue, true);
});

pin.addEventListener('click', () => {
  const queue = menuQueue;
  closeMenu();
  if (queue) void setPinned(queue.id, !queue.pinned);
});

del.addEventListener('click', () => {
  const queue = menuQueue;
  closeMenu();
  if (queue) void remove(queue.id);
});

document.addEventListener('pointerdown', (e) => {
  if (
    !menu.hidden &&
    !menu.contains(e.target as Node) &&
    e.target !== menuAnchor
  )
    closeMenu();
});

menu.addEventListener('keydown', (e) => {
  const items = [
    ...menu.querySelectorAll<HTMLButtonElement>(
      '[role="menuitem"]:not([hidden])',
    ),
  ];
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (step) {
    e.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(at + step + items.length) % items.length]?.focus();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeMenu();
  }
});

function queueRow(
  template: HTMLTemplateElement,
  queue: SavedQueue,
  isPlaying: boolean,
): DocumentFragment {
  const row = template.content.cloneNode(true) as DocumentFragment;
  const playing = queue.items[queue.current] ?? queue.items[0];
  const title = playing ? playing.title || playing.id : '';
  find(row, '.title').textContent = title;
  const meta = queueMeta(queue, !queue.pinned);
  find(row, '.meta').textContent = isPlaying
    ? `${t('nowPlaying')} · ${meta}`
    : meta;
  const res = find<HTMLButtonElement>(row, '[data-action="restore"]');
  res.disabled = isPlaying;
  res.title = `${t('restore')}: ${title}`;
  res.addEventListener('click', () => void restore(queue, false));
  const preview = find<HTMLOListElement>(row, '.preview');
  preview.id = `preview-${queue.id}`;
  preview.replaceChildren(
    ...queue.items.map((item, i) => {
      const li = document.createElement('li');
      li.textContent = item.title || item.id;
      li.title = [item.title, item.channel].filter(Boolean).join(' — ');
      if (i < queue.current) li.className = 'watched';
      if (i === queue.current) li.setAttribute('aria-current', 'true');
      return li;
    }),
  );
  const expand = find<HTMLButtonElement>(row, '[data-action="preview"]');
  expand.setAttribute('aria-label', t('showVideos'));
  expand.setAttribute('aria-controls', preview.id);
  expand.addEventListener('click', () => {
    preview.hidden = !preview.hidden;
    expand.setAttribute('aria-expanded', String(!preview.hidden));
  });
  const more = find<HTMLButtonElement>(row, '[data-action="menu"]');
  more.setAttribute('aria-label', t('moreActions'));
  more.addEventListener('click', () =>
    menu.hidden ? openMenu(more, queue) : closeMenu(),
  );
  return row;
}

function groupHeader(text: string): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'group';
  li.textContent = text;
  return li;
}

async function render(): Promise<void> {
  const queues = await loadQueues();
  const list = find<HTMLUListElement>(document, '#queues');
  const template = find<HTMLTemplateElement>(document, '#queue');
  const playingId = await playing;
  list.replaceChildren(
    ...groupQueues(queues, Date.now()).flatMap(([group, items]) => [
      groupHeader(t(group)),
      ...items.map((q) => queueRow(template, q, q.id === playingId)),
    ]),
  );
  const empty = find<HTMLParagraphElement>(document, '#empty');
  empty.textContent = t('empty');
  empty.hidden = queues.length > 0;
}

document.documentElement.lang = chrome.i18n.getUILanguage();
find(document, '#heading').textContent = t('savedQueues');
restoreAll.textContent = t('restoreAll');
del.textContent = t('delete');
undo.textContent = t('undo');
find(document, '#show-button-label').textContent = t('showButton');
find(document, '#settings-heading').textContent = t('settings');

const listView = find(document, '#list-view');
const settingsView = find(document, '#settings-view');

const openSettings = find<HTMLButtonElement>(
  listView,
  '[data-action="settings"]',
);

const back = find<HTMLButtonElement>(settingsView, '[data-action="back"]');
openSettings.setAttribute('aria-label', t('settings'));
back.setAttribute('aria-label', t('back'));

openSettings.addEventListener('click', () => {
  listView.hidden = true;
  settingsView.hidden = false;
  back.focus();
});

back.addEventListener('click', () => {
  settingsView.hidden = true;
  listView.hidden = false;
  openSettings.focus();
});

async function saveSettings(change: Partial<Settings>): Promise<void> {
  const settings: Settings = { ...(await loadSettings()), ...change };
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

const showButton = find<HTMLInputElement>(document, '#show-button');

const restoreChoices = [
  ...document.querySelectorAll<HTMLInputElement>('input[name="restore"]'),
];

find(document, '.choice legend').textContent = t('restoreSetting');

for (const el of document.querySelectorAll<HTMLElement>('[data-text]')) {
  el.textContent = t(el.dataset.text as MessageKey);
}

// role="switch" requires aria-checked, kept in step with the checkbox.
const syncSwitch = (): void =>
  showButton.setAttribute('aria-checked', String(showButton.checked));

void loadSettings().then((settings) => {
  showButton.checked = settings.showButton;
  syncSwitch();
  for (const choice of restoreChoices)
    choice.checked = choice.value === settings.restore;
});

showButton.addEventListener('change', () => {
  syncSwitch();
  void saveSettings({ showButton: showButton.checked });
});

for (const choice of restoreChoices) {
  choice.addEventListener('change', () => {
    if (choice.value === 'full' || choice.value === 'remaining')
      void saveSettings({ restore: choice.value });
  });
}

void render();

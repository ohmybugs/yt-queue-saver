// Split button in the masthead: restore the latest queue, or pick one of
// the saved ones from its menu.

import { queueMeta, t } from './i18n.ts';
import { groupQueues, type SavedQueue } from './queue.ts';

export interface RestoreButtonHandlers {
  restore: (queue: SavedQueue) => void;
  manage: () => void;
}

const SVG = 'http://www.w3.org/2000/svg';
// Material Symbols "playlist_play" and "keyboard_arrow_down".
const QUEUE_ICON = 'M3 10h11v2H3zm0-4h11v2H3zm0 8h7v2H3zm13-1v8l6-4z';
const ARROW_ICON = 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z';

// Colors from YouTube's chip and menu theme variables, fallbacks are its light theme.
const CSS = `
  :host { display: flex; align-items: center; flex: none; margin-right: 8px; }
  .split { display: flex; height: 40px; border-radius: 20px; overflow: hidden; }
  button {
    display: flex; align-items: center; gap: 6px; height: 40px; margin: 0;
    border: 0; cursor: pointer; color: var(--yt-sys-color-baseline--text-primary, #0f0f0f);
    background: var(--yt-sys-color-baseline--additive-background, rgb(0 0 0 / 0.05));
    font: 500 14px/20px "Roboto", "Arial", sans-serif;
  }
  button:disabled { cursor: default; color: var(--yt-sys-color-baseline--text-disabled, #909090); }
  button:not(:disabled):hover, button[aria-expanded="true"] {
    background: var(--yt-sys-color-baseline--button-chip-background-hover, rgb(0 0 0 / 0.1));
  }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
  .main { padding: 0 10px 0 14px; }
  .more { padding: 0 8px; position: relative; }
  .more::before {
    content: ""; position: absolute; left: 0; top: 10px; bottom: 10px; width: 1px;
    background: var(--yt-sys-color-baseline--outline, rgb(0 0 0 / 0.1));
  }
  svg { width: 24px; height: 24px; fill: currentColor; flex: none; }
  .more svg { transition: transform 0.2s; }
  .more[aria-expanded="true"] svg { transform: rotate(180deg); }
  [role="menu"] {
    position: fixed; z-index: 2300; min-width: 240px; max-width: 360px;
    margin: 0; padding: 8px 0; border-radius: 12px; box-sizing: border-box;
    background: var(--yt-sys-color-baseline--menu-background, #fff);
    box-shadow: 0 4px 32px rgb(0 0 0 / 0.1);
    color: var(--yt-sys-color-baseline--text-primary, #0f0f0f);
  }
  [role="menu"][hidden] { display: none; }
  [role="menuitem"] {
    display: block; width: 100%; height: auto; padding: 8px 16px; border-radius: 0;
    background: transparent; text-align: left; font-weight: 400;
  }
  [role="menuitem"]:hover, [role="menuitem"]:focus-visible {
    background: var(--yt-sys-color-baseline--tonal-state-layer, rgb(0 0 0 / 0.1)); outline: none;
  }
  .title { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .meta { display: block; font-size: 12px; line-height: 18px; color: var(--yt-sys-color-baseline--text-secondary, #606060); }
  .group {
    padding: 8px 16px 4px; font-size: 12px; line-height: 18px; font-weight: 500;
    color: var(--yt-sys-color-baseline--text-secondary, #606060);
  }
  hr { margin: 8px 0; border: 0; border-top: 1px solid var(--yt-sys-color-baseline--outline, rgb(0 0 0 / 0.1)); }
  @media (prefers-reduced-motion: reduce) { .more svg { transition: none; } }
`;

function icon(path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', path);
  svg.append(p);
  return svg;
}

function button(
  className: string,
  ...children: (Node | string)[]
): HTMLButtonElement {
  const el = document.createElement('button');
  el.className = className;
  el.append(...children);
  return el;
}

function menuItem(
  title: string,
  meta: string,
  run: () => void,
): HTMLButtonElement {
  const label = document.createElement('span');
  label.className = 'title';
  label.textContent = title;
  const item = button('', label);
  item.setAttribute('role', 'menuitem');
  item.tabIndex = -1;
  if (meta) {
    const sub = document.createElement('span');
    sub.className = 'meta';
    sub.textContent = meta;
    item.append(sub);
  }
  item.addEventListener('click', run);
  return item;
}

const firstTitle = (queue: SavedQueue): string => {
  const item = queue.items[queue.current] ?? queue.items[0];
  return item?.title || item?.id || '';
};

export function restoreButton(
  queues: SavedQueue[],
  enabled: boolean,
  on: RestoreButtonHandlers,
): HTMLElement {
  const host = document.createElement('yqs-restore');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = CSS;

  const [latest] = queues;
  const main = button('main', icon(QUEUE_ICON));
  main.dataset.yqs = 'restore-latest';
  main.title = t('restoreQueue');
  main.setAttribute('aria-label', t('restoreQueue'));
  main.disabled = !enabled || !latest;
  if (latest) main.addEventListener('click', () => on.restore(latest));

  const more = button('more', icon(ARROW_ICON));
  more.dataset.yqs = 'menu';
  more.setAttribute('aria-label', t('savedQueues'));
  more.setAttribute('aria-haspopup', 'menu');
  more.setAttribute('aria-expanded', 'false');

  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', t('savedQueues'));
  menu.hidden = true;
  const groups = groupQueues(queues, Date.now()).map(([group, saved], n) => {
    const label = document.createElement('div');
    label.className = 'group';
    label.id = `yqs-group-${n}`;
    label.textContent = t(group);
    const el = document.createElement('div');
    el.setAttribute('role', 'group');
    el.setAttribute('aria-labelledby', label.id);
    el.append(
      label,
      ...saved.map((q) => {
        const item = menuItem(
          firstTitle(q),
          queueMeta(q, group !== 'pinned'),
          () => {
            close();
            on.restore(q);
          },
        );
        item.disabled = !enabled;
        return item;
      }),
    );
    return el;
  });
  const items = [
    ...groups.flatMap((g) => [
      ...g.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ]),
  ];
  const manage = menuItem(t('manageQueues'), '', () => {
    close();
    on.manage();
  });
  menu.append(
    ...groups,
    ...(items.length ? [document.createElement('hr')] : []),
    manage,
  );
  const focusable = [...items, manage];

  const onOutside = (e: Event): void => {
    if (!e.composedPath().includes(host)) close();
  };
  function close(): void {
    if (menu.hidden) return;
    menu.hidden = true;
    more.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutside, true);
    window.removeEventListener('scroll', close, true);
  }
  function open(): void {
    const rect = more.getBoundingClientRect();
    menu.hidden = false;
    menu.style.top = `${rect.bottom + 4}px`;
    menu.style.right = `${document.documentElement.clientWidth - rect.right}px`;
    more.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('scroll', close, true);
    focusable[0]?.focus();
  }

  more.addEventListener('click', () => (menu.hidden ? open() : close()));
  menu.addEventListener('keydown', (e) => {
    const at = focusable.indexOf(root.activeElement as HTMLButtonElement);
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      e.preventDefault();
      focusable[(at + step + focusable.length) % focusable.length]?.focus();
    } else if (e.key === 'Escape') {
      close();
      more.focus();
    }
  });

  const split = document.createElement('div');
  split.className = 'split';
  split.append(main, more);
  root.append(style, split, menu);
  return host;
}

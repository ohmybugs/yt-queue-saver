# YT Queue Saver

Chrome extension that keeps your YouTube queue across reloads and closed tabs,
and recreates it as a real YouTube queue, not a playlist. Data stays in
`chrome.storage.local`; the only permission is `storage` on youtube.com.

## Install

```sh
npm ci
npm run build
```

Open `chrome://extensions`, enable Developer mode, then "Load unpacked" and
pick this folder.

## Checks

```sh
npm run typecheck
npm test           # unit tests
npm run test:e2e   # real YouTube in headless Chrome, HEADED=1 to watch
```

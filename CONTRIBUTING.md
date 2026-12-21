# Contributing

Issues and pull requests are welcome.

## Setup

```sh
npm ci
npm run build
```

Load the folder in `chrome://extensions` with "Load unpacked" and reload the
extension after each build.

## Before opening a pull request

```sh
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

## Ground rules

- The only permission is `storage` on youtube.com. Pull requests that add
  permissions, network requests, analytics or remote code won't be merged.
- Data stays in `chrome.storage.local`.
- UI elements follow YouTube's own look and theme variables.
- New user-facing text goes in every file under `_locales/`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/).
- Notable changes get a line under `Unreleased` in `CHANGELOG.md`.

## Releasing

Bump `version` in `manifest.json` and `package.json`, move the `Unreleased`
entries under the new version, then push a `vX.Y.Z` tag. A tag with a suffix,
like `vX.Y.Z-beta.1`, is published as a pre-release.

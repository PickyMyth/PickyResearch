# Contributing to Field Research Workspace

Open an issue describing the problem and the smallest change that would address it. For a bug, give the affected revision, browser, steps and expected behaviour. Please follow the [code of conduct](CODE_OF_CONDUCT.md) and use [private reporting](SECURITY.md) for security concerns.

## Before opening a pull request

Use Node.js 24 and run `npm ci`, `npm run build` and `npm test`. Follow the [local setup](README.md) to test the interface with a disposable database. Keep migrations additive and check existing case links after changes. For changes to recurrence, cover multiple points from one business and points from two distinct businesses.

Use only synthetic fixtures. Never commit real notes, exported records, local accounts, provider keys, database identifiers or backups.

Describe your changes, checks and limitations. Include only material you have permission to contribute under the repository licence.

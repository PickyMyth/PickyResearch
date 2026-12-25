# Field Research Workspace

Fieldwork V3 helps a three-person team turn business visits into research questions. Keep a record of what each business said, link individual observations to a problem and compare evidence across visits.

A problem appears in **Recurring Problems** once it has linked **Problem** points from two or more distinct business records. Multiple points from one business count once. Linking a business without a problem point does not count.

## Run locally

Use Node.js 24 with npm. From a fresh checkout in Windows PowerShell, run

```powershell
npm.cmd ci
npm.cmd run accounts
npx.cmd wrangler d1 migrations apply DB --local
npm.cmd run dev
```

Choose three display names or press Enter for defaults. Confirm local migrations if prompted. Open the localhost address printed by Wrangler and select a profile. On macOS or Linux, use `npm` and `npx` in place of the Windows commands.

Local profile selection is password-free. Keep the server on your device. The accounts script creates private files that must stay out of Git. For existing installations, see the [upgrade instructions](docs/operations.md) first.

## Try a fictional case

1. In a disposable local workspace, open **Settings → Import JSON** and select [fictional-workspace.json](examples/fictional-workspace.json).
2. Confirm the import once. Each import creates new copies.
3. Open **Recurring Problems** and find **Collection status gets lost at shift change**.
4. Compare the café and print shop reports. Unlink one problem point and save the case to see how the recurrence rule works.

## What you can do

- Record visits, capture bullet-point evidence, add custom fields and compare businesses.
- Link problem cases to specific observations and manual brainstorming notes.
- Queue field records while a signed-in session is open offline. Reconnect to sync.
- Export selected records or back up the workspace. Summaries have a separate export.
- Optionally request summaries from a configured provider. Review selected data before sending it.

## Development

React and TypeScript power the client. The Cloudflare Worker uses D1 for shared records. The [operations guide](docs/operations.md) covers configuration, backups, upgrades and deployment.

```sh
npm run build
npm test
```

The tests use synthetic records, a local D1 runtime and mock provider responses. No live API key is needed.

## Privacy and access

Only share an installation with a trusted team. Hosted mode uses one shared password and all three profiles have equal permissions. Members can switch profiles. Browser drafts and exports may contain plain text. Keep real databases, exports and local configuration private. This repository ships with a placeholder D1 ID and no live database.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT licence](LICENSE)

Built by Picky Pixel · Powered by Picky Studios

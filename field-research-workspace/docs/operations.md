# Fieldwork operations

Run commands from the repository root. Use a disposable local copy for experiments. Keep deployment settings and live data outside a public checkout.

## 1. Start locally on Windows

Use Node.js 22.19+ (Node 24 LTS recommended). Extract the source ZIP into a new folder and open PowerShell in the folder containing package.json.

**Fresh installation** (only if you have no existing records or profiles to preserve):

```powershell
npm.cmd ci
npm.cmd run accounts
npx.cmd wrangler d1 migrations apply DB --local
npm.cmd run dev
```

The accounts command asks for three display names. It generates the private profile configuration and an encryption master key in .dev.vars. Open the localhost URL printed by Wrangler and select a profile. No individual passwords are needed locally. Do not expose the local password-free server to the internet.

**Upgrade V2.1 in place** (recommended if you have existing data):

1. Stop the existing dev server with Ctrl+C.
2. Back up the entire existing project, particularly .wrangler, .dev.vars, accounts.secret and wrangler.jsonc.
3. Extract V3 into a separate folder. Copy the new source directories and files over the old source (src, worker, migrations, scripts, tests, package.json, package-lock.json, tsconfig.json, index.html). Retain the installed .dev.vars, .wrangler, accounts.secret and any configured live D1 database ID in wrangler.jsonc. The bundled config has the all-zero placeholder; never replace a real database ID with that placeholder.
4. Do not run the accounts command again. Run:

```powershell
npm.cmd ci
npx.cmd wrangler d1 migrations apply DB --local
npm.cmd run dev
```

Migration 0003 adds problem cases; existing record, point, idea, summary and profile tables remain unchanged. Migration 0002 is applied if absent. Existing extra-provider keys are intentionally inactive; remove them or replace them in Settings. Research from an older localhost folder will not appear in a fresh differently located database.

## 2. Problem-first workflow

- Overview shows real problem-case counts, recurring cases, researched businesses and brainstorming notes, plus recent problem cases and field visits.
- Problems allows standalone problem cases: title, description, affected people/businesses, reported frequency, workarounds, notes, manual priority, tags, status, linked source businesses, linked individual evidence and linked brainstorming notes. No business is required to create a case.
- Field evidence beneath problem cases is the original cross-business problem-point list. Select Investigate to create a case from a point. Alternatively edit any case and select additional supporting points. Original records remain unchanged.
- Recurring Problems includes only cases with linked **Problem** points from at least two distinct existing businesses. General observations and business links alone do not establish recurrence. Grouping is manual.
- The original Add Record, Research Database, comparisons, filters, and manual Brainstorming remain available. Problem-case Explore opens a manual brainstorming note prefilled with the problem and evidence links; save the note, then link it to the case. Existing brainstorming is never modified by AI.
- Summaries contains generated summaries and manually written notes. Copy, edit, delete, export JSON and regenerate (regeneration creates a new entry). A generated summary is saved automatically as a separate entry. No automatic AI calls or ideas.
- Cases have shared version checks and authenticated author/last-editor metadata. Deleting a case does not delete raw research. Deleted source records remain visible as unresolved links in the case editor.
- While signed in online, the visible workspace refreshes shared research roughly every minute and on focus. Individual editors preserve local edits and reject stale writes. Summaries also auto-refresh while visible, preserving local edits and their source versions. Other people see your saved changes when their deployed workspace refreshes; independent local D1 databases do not sync.

## 3. Optional summaries

Core collection, comparison and export work without credentials for AI. Provider connections are optional. Review Settings and the endpoints in `worker/ai.ts` before enabling them. Never commit keys or sensitive research. Only summarise information that your team has permission to send to the selected provider. A hosted Worker cannot reach a personal router on your computer. Check summaries against the original observations.

## 4. Cloudflare deployment

The local database is not the public Cloudflare database. Use your own authorised Cloudflare account, create a D1 database and retain its real UUID. If you're upgrading an existing deployment, keep its existing Worker name and D1 binding/UUID.

```powershell
npx.cmd wrangler login
npx.cmd wrangler d1 create field-research-db
```

For new deployments, insert the real D1 UUID in wrangler.jsonc (binding DB). Apply migrations:

```powershell
npx.cmd wrangler d1 migrations apply DB --remote
npm.cmd run deploy
Get-Content accounts.secret -Raw | npx.cmd wrangler secret put ACCOUNTS
npx.cmd wrangler secret put WORKSPACE_PASSWORD
npx.cmd wrangler secret put AI_MASTER_KEY
```

At the secret prompts, enter a strong shared workspace password (minimum 16 characters) and the same private random encryption master key from .dev.vars if importing encrypted configuration. For a new deployment, any new cryptographically random master key of 32+ characters is suitable. Never deploy LOCAL_PROFILES=true. Remote login fails until the workspace password is configured. Remote visitors see generic profile labels; enter the shared password and choose the appropriate profile. All three profiles have equal permissions.

Optional shared NaraRouter:

```powershell
npx.cmd wrangler secret put NARA_API_KEY
npx.cmd wrangler secret put NARA_MODEL
```

For an authorised remotely hosted FreeLLMAPI router, use `npx.cmd wrangler secret put FREELLM_BASE_URL` and enter its approved HTTPS /v1 endpoint. No public router or API key is bundled.

For later updates, use `npm.cmd test`, apply remote migrations and `npm.cmd run deploy`. The Cloudflare free-tier resource limits and provider limits are subject to change; verify current limits before enabling external services. The full dataset is refreshed for this small, trusted three-person workspace; monitor request/read usage as records grow.

## 5. Data protection and offline drafts

Original record editing, individual bullets, researcher attribution, custom fields, offline IndexedDB drafts, version checks and shared D1 storage remain. Sign in online and keep the page open for offline recording. Submit or queue a record to sync when connectivity returns. Problem case edits and brainstorming remain online-only; export a draft from the case editor if needed. The app does not provide offline cold-start authentication. Local drafts are not encrypted; use trusted devices and avoid unnecessary personal details.

Export selection and filters in Research Database as CSV, JSON, plain text or clipboard. Problems offers CSV/text and copy; the original field evidence has its own export. Settings JSON backup includes cases, original records, points and brainstorming. JSON import adds new copies and remaps case links, business and note IDs. Summaries are separately exported through their own JSON button. Imports are validated before requests but can partially finish if the network fails. Exact shared SQL backups preserve the original IDs/timestamps.

### Exact D1 backup/restore

Ask researchers to stop edits while taking a backup. Export the data of each table, not secrets or sessions:

```powershell
New-Item -ItemType Directory -Force backups
npx.cmd wrangler d1 export DB --remote --table records --no-schema --output backups/records.sql
npx.cmd wrangler d1 export DB --remote --table points --no-schema --output backups/points.sql
npx.cmd wrangler d1 export DB --remote --table ideas --no-schema --output backups/ideas.sql
npx.cmd wrangler d1 export DB --remote --table problem_cases --no-schema --output backups/problem_cases.sql
npx.cmd wrangler d1 export DB --remote --table summaries --no-schema --output backups/summaries.sql
```

Use --local instead of --remote for the local DB. Keep backups private. To restore, create a new D1 database, configure its real UUID as DB in a copy of wrangler.jsonc, apply all migrations, then execute the saved SQL in the same order. For each file use `npx.cmd wrangler d1 execute DB --remote --file backups/<file>.sql`. Verify the data before switching the live Worker. Do not restore sessions or credentials from a research backup. Re-enter personal provider credentials; separately preserve AI_MASTER_KEY if restoring encrypted configurations. Never delete the old database as part of testing.

## 6. Verification

```powershell
npm.cmd run build
npm.cmd test
```

Integration tests use a real local Miniflare D1 database and synthetic fixtures, and intercept provider requests to exercise both endpoints without consuming actual tokens. The suite covers auth modes, original CRUD, case sharing/linking, conflict detection, encrypted per-profile keys, shared NaraRouter fallback, provider routing, model listing, synthetic test, summary scopes, summary editing/deletion, rate limit and original record preservation. Build verifies TypeScript and production bundling.

Manual verification after starting:
- Click each profile and check the problem-first Overview.
- Add two field records with independently reported problems, then use Investigate and link both problem points. The case should appear in Recurring Problems.
- Verify two profiles see the same case and edits are conflict-checked.
- Check filters, CSV/JSON export, existing research comparison, manual brainstorming and dark mode.
- Save your own provider credentials, list models, and run Test saved connection. Then manually summarise a non-confidential test record.
- Test reconnecting and queued business record sync on mobile while signed in.
- Use a test database for any restore exercise.

Live NaraRouter/FreeLLMAPI account credentials and remote deployment are not included or tested. The automated provider tests use mock responses at the documented URLs; actual access depends on valid key, model availability, running router, permitted usage, and provider quotas. Browser visual testing is not included in the automated suite.

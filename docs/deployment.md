# Deployment

The Website and Studio are separate applications.

| Part | Where |
| --- | --- |
| Website | Vercel project `setebaid-2026` on the Studio ROVST team, production address `setebaidservices.org` since 2026-10-15, preview address `setebaid-2026.vercel.app` |
| Studio | `setebaid.sanity.studio` |
| Content | Sanity project `o36mi5w4`, dataset `production` |
| Code | GitHub `ovsw/setebaidservices.org-2026`, production branch `main` |

## Website on Vercel

1. Import the GitHub repository into Vercel as the project `setebaid-2026`.
2. Set the project root directory to `frontend`.
3. Add the variables from `frontend/.env.local.example`. Set
   `NEXT_PUBLIC_SITE_ENV=production` in Vercel's Production environment so the
   deployed site is indexable. Keep `development` locally and for Preview
   deployments so unfinished revisions remain `noindex`.
   The production build fails when a key the example file sets above its
   "# Optional" line is missing in Vercel, or a Formspark ID is still
   `echo` (`frontend/scripts/check-production-env.mjs`). The last good
   deployment stays live. Add a new key to Vercel before you merge the pull
   request that needs it; Trigger.dev has its own copy of the form keys,
   which nothing checks.
4. Use `main` as the production branch.
5. A ruleset on `main` requires the GitHub `Release gate` check before a pull
   request can merge. Repository admins may bypass it; do not.

Vercel CLI: the project is in the team `studio-rovst`, so add `--scope
studio-rovst`, for example `vercel env ls production --scope studio-rovst`.
Do not run `vercel link` inside `frontend/`: it rewrites `.env.local`.

Vercel may create preview deployments for pull requests. Production deploys come only from verified revisions merged into `main`, or from a rebuild of `main` when a redirect changes (below).

## Redirects go live on publish

The Website compiles the published Redirect documents into its redirect rules
at build time, so they run before any site code. A Sanity webhook starts a new
production build when a published redirect changes. The change is live a few
minutes after you publish, when that build is ready.

| Setting | Value |
| --- | --- |
| Vercel deploy hook | Name `sanity-redirects`, branch `main`, in the project's Git settings |
| Sanity webhook | Name "Rebuild the Website when a redirect changes", in the project's API settings |
| Dataset | `production` |
| Trigger | Create, update and delete |
| Filter | `_type == "redirect"` |
| Drafts and versions | Off, so draft edits do not start a deploy |
| Projection | `{_id}` |
| HTTP method | `POST`, to the deploy hook URL |

The deploy hook URL is a secret: anyone who has it can start a deploy. It is
kept only in Vercel, in the Sanity webhook, and in the local setup file (see
[Where the keys go](#where-the-keys-go)). Section b of `pnpm setup:qr` creates
both settings and checks them; re-run it to check them again.

To confirm that it works, publish a change to a redirect. A new production
deployment from the hook `sanity-redirects` appears in Vercel within a few
seconds. When it is ready, the changed rule works on the Website.

## Content goes live on publish

The Website keeps the Sanity content of each page in its cache, and each
cached read carries Sanity's sync tags: labels for the content it used.
`<SanityLive />` expires them only while a visitor has a page open, so the
Sanity Function `invalidate-tags` (`studio/functions/invalidate-tags`) does it
on every publish, with no visitor needed. This is next-sanity's "guaranteed
live content updates" setup:

1. After a publish, Sanity calls the function with the sync tags of the
   changed content.
2. The function sends them to `/api/revalidate-tags`, which expires each one.
   Every page that shows the change (a story on the home page and on the
   stories index) is fresh on its next visit, and no other page is.
3. The function calls `done()`. Only then does Sanity tell open pages about
   the change (`<SanityLive waitFor="function" />` in production), so they
   never reload the old version.

| Setting | Value |
| --- | --- |
| Blueprint | `studio/sanity.blueprint.ts`, stack `production` in project `o36mi5w4`. It binds the function to `SANITY_STUDIO_PROJECT_ID` and `SANITY_STUDIO_DATASET` from `studio/.env.local` |
| Function | `invalidate-tags`, for the `production` dataset |
| Function variable `REVALIDATE_TAGS_URL` | `https://setebaidservices.org/api/revalidate-tags` (since launch, 2026-10-15) |
| Function variable `SANITY_REVALIDATE_SECRET` | The same value as the Website's |
| Website variable `SANITY_REVALIDATE_SECRET` | In Vercel, Production, sensitive |

The secret is kept only in Vercel, in the function's variables, and in the
local setup file. The route refuses a call without it.

Deploy a changed function from the repository root, then check its log after a
publish:

```bash
pnpm --dir studio exec sanity blueprints deploy
pnpm --dir studio exec sanity functions logs invalidate-tags
```

A new checkout links to the stack with
`pnpm --dir studio exec sanity blueprints config --edit --project-id o36mi5w4 --stack production`
(the link is in the ignored `studio/.sanity/`). Function runs are part of the Sanity plan's
included usage (500,000 a month); each publish uses one.

## Studio on Sanity

Deploy the Studio after every merge into `main` that changes the Studio code
or the schema. The agent that merges does it right away, without asking; the
deploy also deploys the schema. Until then, editors at setebaid.sanity.studio
work in an outdated Studio: unknown-field warnings, missing fields, wrong
initial values.

Add the local values from `studio/.env.local.example`. Confirm that the
deployed Website origin in `studio/.env.production` is correct. Then deploy
from a clean checkout of the merged `main`, at the repository root:

```bash
pnpm setup:sanity-cors
pnpm deploy:studio
```

`pnpm deploy:studio` and `pnpm --dir studio deploy` use the same guard. They
take the preview origin and Studio app ID from `studio/.env.production`,
even when the terminal has local values set. The auth token comes from
`studio/.env.local`. A missing setting, local address, or non-HTTPS preview
stops the command before build or upload. The command always builds a fresh
Studio; it does not accept arguments that could skip the build.

Do not deploy with `sanity deploy` directly or preload `.env.local` into the
terminal. Direct CLI deployment bypasses the guard.

Vercel deploys the Website on its own; nothing deploys the Studio on its own,
so the merging agent runs `pnpm deploy:studio`. Vercel deployment uses the
existing project configuration and credentials.

## Accounts and keys for the QR mechanism

The QR mechanism (spec #43) needs accounts and keys that only Ovi can create.
A guided script walks through them, one section at a time:

```bash
pnpm setup:qr          # shows the sections and asks which to run
pnpm setup:qr a b      # runs sections a and b only
```

| Section | What it sets up | Unblocks | Phase |
| --- | --- | --- | --- |
| a | Vercel Web Analytics, and the Web Analytics Plus add-on for the Studio ROVST team | #49 | 1 |
| b | A Vercel deploy hook on `main`, and a Sanity webhook that calls it when a published Redirect is created, changed or deleted | #48 | 1 |
| c | A Formspark workspace (upgraded, for API access), the "Ask about camp" form, and an API token that can read and delete submissions | #50, #52 | 2 |
| d | A Trigger.dev project, two Production keys, and an email alert for failed runs | #51, #52, #53 | 2 |
| e | A Neon project on the Free plan, and its pooled connection string | #51, #54 | 2 |
| f | A Vercel API token that the analytics copy job uses | #53 | 2 |
| g | An encryption key for form entries, generated on this computer | #51 | 2 |
| h | A Resend API key that sends the nightly gap report to your Resend account's email | #52 | 2 |

Each section ends with a check that the service accepts the new key. Where a
service has no API for the check (Web Analytics Plus), the
script asks you to confirm what the dashboard shows.

The script needs `node`, `jq`, the Vercel CLI (logged in with access to the
Studio ROVST team), `psql` for section e, and `openssl` for section g. Section b
reads `SANITY_AUTH_TOKEN` from `studio/.env.local` to create the Sanity webhook.

### Where the keys go

The script never prints a secret and never writes one into the repository.

| Variable | Vercel (Production, Preview) | Trigger.dev (prod) | Section |
| --- | --- | --- | --- |
| `FORMSPARK_FORM_ID` (Ask about camp) | yes | yes | c |
| `FORMSPARK_MEMORIAL_CARD_FORM_ID` | yes | yes | c |
| `FORMSPARK_PARENTS_GUIDE_FORM_ID` | yes | yes | c |
| `FORMSPARK_API_TOKEN` | | yes | c |
| `TRIGGER_SECRET_KEY` (the "website" key) | yes | | d |
| `DATABASE_URL` | yes | yes | e |
| `VERCEL_ANALYTICS_TOKEN` | yes | yes | f |
| `VERCEL_TEAM_ID` | yes | yes | f |
| `VERCEL_PROJECT_ID` | Vercel provides it | yes | f |
| `FORM_ENCRYPTION_KEY` | yes | yes | g |
| `RESEND_API_KEY`, `REPORT_EMAIL_TO` | | yes | h |

Vercel stores each one as a sensitive variable. New values reach the Website
with its next deployment.

The script also keeps every value in `~/.config/setebaid/qr-mechanism.env`,
outside git and readable only by you. Set `QR_SETUP_ENV_FILE` to use another
path. A re-run offers the saved values, so press Enter to keep them. The file
also holds values that go nowhere else: the deploy hook URL, the
Trigger.dev "setup-script" key that lets the script write Trigger.dev
variables, and `FORMSPARK_TEMPLATE_TOKEN`, which `pnpm form-emails` uses to
write the form emails (see `docs/agents/form-notifications.md`).

Sections c, e, f, g and h write to Trigger.dev only after section d has run.
Section d copies every value that is already saved, so the order does not
matter. Section g keeps the saved encryption key unless you choose to replace
it, because a new key makes requests that still wait for a retry unreadable.

### Form entries in Neon

Each "Ask about camp" request goes on two paths at the same time: to
Formspark, which emails the office, and, encrypted, to the Trigger.dev task
`store-form-entry`, which writes it to Neon and retries for about two and a
half hours. The request counts as sent when one path accepts it. Two nightly
Trigger.dev jobs keep the store complete and clean:

| Job | When (New York time) | What it does |
| --- | --- | --- |
| `fill-form-entry-gaps` | 04:00 | Reads the last eight days of Formspark. Copies into Neon each request older than three hours that Neon is missing (path A failed). Finds each Neon request one to seven days old with no Formspark copy (path B failed). Records each such delivery gap one time in the `delivery_gaps` table, for the dashboard, and emails the new ones to `REPORT_EMAIL_TO` |
| `delete-old-form-entries` | 04:30 | Deletes the requests received more than three years ago, in Neon and in Formspark, and logs how many |

Both jobs run in Production only and record their last successful run in
`job_state`. The gap report names submission IDs, times, Sources and pages,
never family details. If the email fails, the next night sends it.

The free plan of Trigger.dev allows one alert destination. Section d sets it
to Ovi's email for task run failures in Production, so the last failed attempt
of any task sends an email.

### Analytics copy in Neon

Each night at 03:00 (New York time), the Trigger.dev task `copy-analytics`
copies the production page views and the `qr_scan`, `call_tap` and
`email_tap` counts from Vercel Web Analytics into Neon, one daily total per
Source, page and metric. It also copies the `give_click` counts, one total per
appeal: the appeal's code is the Source and the page is empty. A day is an Eastern (America/New_York) day. The first
run copies every day since Web Analytics was enabled; later runs copy again
from the day before their last success, and replace those days' numbers.

The team dashboard's "Get the latest data" button runs the same copy in the Website,
so the numbers are fresh when someone looks; the nightly run keeps the history
complete when nobody does. A copy that finished less than two minutes ago is
not repeated. The dashboard shows the last copy and the next nightly one.
Section f gives the job and the Website their keys.

After sections d, e and g have run, and again after each change under
`frontend/db/migrations` or `frontend/trigger`:

```bash
pnpm db:migrate                                   # creates or updates the Neon tables
pnpm trigger:deploy                               # needs `npx trigger.dev login` one time
```

`pnpm db:migrate` reads `DATABASE_URL` from the file that `pnpm setup:qr`
keeps. It applies each file in `frontend/db/migrations` one time, in name
order.

## Before the first production deploy

- Run `pnpm verify`.
- Run `pnpm setup:sanity-cors` to add the Website and Studio origins to the
  Sanity project's CORS settings.
- Confirm the Vercel root directory is `frontend`.
- Confirm the GitHub `Release gate` check is required on `main`.
- Confirm the Studio hostname is `setebaid`.

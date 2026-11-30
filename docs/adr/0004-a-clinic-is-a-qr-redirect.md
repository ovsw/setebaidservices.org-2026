# 4. A clinic is a QR redirect

Date: 2026-11-30

## Status

Proposed, in the clinics pull request, for Ovi's review. From meeting M10
(2026-11-23): "Clinic entities will be established in Sanity to manage custom
messaging and QR labels. A catch-all page with generic messaging will handle
clinics without custom landing pages."

## Context

Each clinic gets a printed QR label. Its scans must be counted like the
October event cards: a stable `/go/` address, the UTM tags with the clinic as
the Source, a `qr_scan` event, and one row per Source on the team dashboard.
All of that already exists for the QR redirect (spec #43):

- the Website compiles published Redirect documents into its redirect rules
  at build time (`frontend/lib/redirects.mjs`), with the conflict, chain and
  `/go/` checks;
- a Sanity webhook filtered to `_type == "redirect"` rebuilds the Website
  when one is published;
- the Studio refuses a duplicate source path or Source name, and the names
  the dashboard keeps for visits without a card.

A separate `clinic` document type would need its own branch in the redirect
query, cross-type checks in both directions in the Studio, and a change to the
webhook filter, which is a project setting only Ovi can make. Until that
setting changed, publishing a clinic would not rebuild the Website and its
address would not work.

## Decision

A clinic is a Redirect with a `clinic` object: the clinic's name, an optional
message for the families who scan its label, and how many labels to print.
Its source is `/go/<code>`, its Source name is the code, and it points to the
clinic's own landing page or, when it has none, to the generic clinic page,
`/go/doctor`. The Studio lists them under "Clinics".

- The import (`pnpm clinics:import`) writes drafts of `redirect-clinic-<code>`,
  matched by code. It never publishes. A clinic's address works once its
  draft is published, because only published redirects are compiled.
- The label sheet (`pnpm clinics:labels`) reads the same documents.
- The Website shows a clinic's message after a QR scan whose Source is that
  clinic, by asking `/api/clinic-message/<code>`.

## Consequences

- Nothing in the redirect compiler, the webhook, the analytics or the
  dashboard changes; clinic rows appear on the dashboard like any card.
- Changing the generic clinic page for every clinic means re-running the
  import with `--generic-page`, because each clinic stores its target.
- "Never edit redirects" (docs/agents/editing.md) covers clinics too: a wrong
  change breaks a printed label.

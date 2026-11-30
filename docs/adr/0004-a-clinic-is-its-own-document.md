# 4. A clinic is its own document

Date: 2026-11-30

## Status

Proposed, in the clinics pull request (#174), for Ovi's review. It replaces
the first version of this record, "A clinic is a QR redirect", written in
the same pull request from the meeting summary.

## Context

In meeting M10 (2026-11-23) Ovi and Setebaid agreed:

- a Clinic entity in Sanity, where the office enters its clinics;
- one template that makes a page for each published clinic that should
  have its own page, with a message the office writes for it;
- a catch-all page with a generic message for every other clinic, with the
  address telling the clinics apart so visits are counted per clinic;
- a QR code that "adapts to what you selected" (own page or catch-all)
  without reprinting, and that the office can download from the clinic in
  Sanity, together with their usual label sheet, six labels a page, with
  the QR code and the address under it, whenever a clinic needs more cards;
- a spreadsheet only to hand over the first list, which Clark turns into
  clinic entries.

The first version made a clinic a QR redirect with a clinic object, a
command line label sheet for Ovi, a "labels to print" count and a pop-up
message. It reused the redirect compiler and its rebuild webhook, but it was
not what was agreed: the office could not download labels in the Studio, a
clinic had no page of its own, and the redirect rules had to change for
something that is not a redirect. It was dropped.

## Decision

A clinic is a `clinic` document (Studio "Clinics", "Clinics list"): its name, a code made
from the name, "This clinic has its own page", and the message for that
page. The code follows the `/go/` code rules and must not clash with another
clinic, a page or a redirect; redirects refuse a clinic's address and code.

- Every clinic's printed address is `/go/<code>`. Its QR code always encodes
  `https://setebaidservices.org/go/<code>`, so switching between own page
  and catch-all needs no new labels.
- The Website's proxy looks the address up at request time
  (`frontend/proxy.ts`, `frontend/lib/clinic-address.ts`), after a published
  page with the same slug. Without its own page, the clinic sends the
  visitor to the catch-all clinic page, tagged with `utm_source=<code>`,
  `utm_medium=qr-card` and `utm_campaign=clinic`. With its own page, the
  address first redirects to itself with those tags, then shows the
  clinic's page: the catch-all page's content under the clinic's name and
  message (`frontend/app/(main)/clinic-page/[code]`, reached only through
  the proxy). Either way the visit is a QR scan from the clinic's code, and
  the analytics and the team dashboard count it like any card.
- The catch-all clinic page, "General page for clinics", is a reference to a
  page in the `clinicSettings` singleton (Studio "Clinics", "Clinic settings"), read
  in the same request as the clinic. Without the settings, the page or a
  routable slug it is `/go/doctor`. A clinic page follows that page, its
  Hidden setting included.
- The QR code and the label sheet are downloaded on the clinic, under its
  code: "Download QR code (PNG)" and "Download label sheet (PDF)". The PDF is
  written by `studio/clinics/label-sheet-pdf.ts`, with no PDF library: one
  page of six labels on the October label positions. Its wording (season,
  "From your care team at", the line beside the QR code, the two camps, the
  dates and place, the closing sentence) comes from the published Clinic
  settings, each field falling back to October's text
  (`shared/clinic-settings.ts`). A long text shrinks, or wraps where it may
  take more lines, to stay on the label.
- `pnpm clinics:import <file.csv>` turns the office's spreadsheet into clinic
  drafts, matched by name or code. It never publishes.

## Consequences

- Publishing, changing or unpublishing a clinic needs no rebuild and no
  webhook change: the proxy and the cached clinic page read it on request,
  and the publish function expires cached content as for any document.
- A visit to a clinic with its own page costs one extra redirect, so the
  page view carries the tags the analytics read. A reload in the same tab
  is not counted as a second scan (`frontend/lib/visit-source.ts`).
- Moving every clinic to another catch-all page, or changing the label
  wording for a new season, is an edit in Clinic settings, with no code
  change. Labels printed earlier keep their old wording.
- Labels are printed by the office. Nobody counts labels.

# Domain context

Shared language for the Setebaid Services website and content system.

## The site

**Website**

The public Next.js application in `frontend/`: the new setebaidservices.org, the site of Setebaid Services, the Pennsylvania not-for-profit that runs Camp Setebaid for children and teens with diabetes.

**Studio**

The separately deployed Sanity editing application in `studio/`.

**Site settings**

Global editable Website identity and content, including the site name, navigation, footer, and contact details.

## Content editing

**Page Builder**

The ordered section editor used to compose a page.

**Section**

One entry in the Page Builder catalogue: one thumbnail, one design, one set
of fields. A section never changes its design through a field; a second
design is a second section. Avoid: layout, variant, look.

**Seam**

A boundary where two neighbouring sections share a background and meet with half the section rhythm on each side.

**Edge**

A boundary where a section meets a different background, a hero, or a tucking section, and keeps the full section rhythm.

**Tuck**

A rounded-top section, or the footer, that overlaps the bottom of the section above by the section radius.

**Run**

A maximal sequence of neighbouring sections of one alternating type that each carry a photo.

**Mirror**

The flipped desktop layout given to odd positions in a run: photo on the right, copy on the left.

**Draft**

Content visible to an authorized editor through preview before publication.

**Published content**

Content available to public Website visitors.

**Hidden**

A published document the public Website treats as missing: its URL returns 404, it has no sitemap entry, and the header and footer drop links to it. Studio Presentation still shows it, published and draft. Pages, stories, categories and the stories index can be Hidden; new ones start Hidden, and an editor unticks it when the client accepts the page. Only an explicit tick hides a document. Separate from the SEO "No Index" setting, which means public but not for search engines.

**Redirect**

A route from one public URL to a current page: permanent (301) for an old URL, temporary (302) for a QR redirect.

**QR redirect**

A redirect with a Source name, from a printed `/go/` address. It adds the UTM tags `utm_source` (the Source), `utm_medium=qr-card` and `utm_campaign` (the campaign tag), and is always temporary, so its target page can change without reprinting the code. A QR redirect whose address is a link in an email carries `utm_medium=email` instead, so its clicks are counted as visits from that Source but not as scans.

**Source**

The name of the card or page that brought a visitor, for example `chop-nurses`. It travels as `utm_source`.

**Clinic**

A doctor's office or clinic that hands out Camp Setebaid labels. In Sanity it is a `clinic` document (Studio "Clinics", "Clinics list"), not a redirect. Its label prints the QR code for `/go/<code>`, and its Source is the code. A clinic with its own page shows the general page's content under its name and message at that address; a clinic without one sends families to the **general page for clinics** (the catch-all clinic page: `/go/doctor` unless "Clinic settings" names another page). Either way a visit counts as a QR scan from the clinic. The office downloads a clinic's QR code and label sheet (six labels a page) from the clinic in the Studio; the label wording is set once for all clinics in "Clinic settings". The first list comes from the clinic spreadsheet (`docs/clinics/`).

**Form entry**

What a visitor sends through one of the Website's forms: an "Ask about camp" request, a memorial card entry or a parent's guide request. Every entry travels the same two paths and is kept for three years. Each form keeps its entries in its own Neon table and posts to its own Formspark form.

**Parent's guide request**

A parent's first name and email, an optional phone and an optional OK to contact ("Setebaid may contact me about camp", unticked by default), sent from the Parent's guide form on `/parents/guide` to ask for the guide. The reply email delivers the guide. Parent's guide requests are not on the team dashboard.

**Memorial card entry**

A donor's details for a memorial or honor card, sent from the Memorial card form on `/donate/memorial`: who is remembered or honored, the gift amount and how the donor gives, who gets the card, the card design and its words, and the donor's contact details. The office mails the card and matches it to the gift by the amount; the family never sees the amount. Memorial card entries are not on the team dashboard.

**Office notification**

The email the office gets for each form entry, sent by Formspark: a heading that says what happened, one line on what to do next, the visitor's answers in form order, at most one action button, and small print with the Source, page, campaign and sent time. The office can press Reply to reach the visitor.

**Reply email**

The email a visitor gets right after sending a form, sent by Formspark to the address they gave: it says the entry arrived and what happens next, promises only what Setebaid already does, and is signed "The Setebaid team".

**Delivery gap**

A form entry that reached only one of its two paths: Neon through Trigger.dev (path A) or Formspark (path B). The nightly gap-filler records each one, so the team dashboard can count them and Ovi gets an email.

**Call status**

What the office did with an "Ask about camp" request, and what came of the call. Open statuses keep the request on the call list: To call (new), No answer, Left a message, Follow up. Closed statuses end it: Plans to register, Not for them, Can't reach. The team dashboard lists the requests with their status and one short note; both are deleted with the request after three years.

## Ownership rules

- Code owns layout, rendering rules, validation, and safe fallbacks.
- Sanity owns editor-managed content and site settings.
- This repository owns its Sanity project, dataset, credentials, and hosting.

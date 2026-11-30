# Content model

The Website reads structured content from one Sanity project and dataset:
project `o36mi5w4`, dataset `production`. The schemas live in
`studio/schemas/` and are registered in `studio/schema-types.ts`.

## Routed content

- `homePage` owns `/`.
- `page` owns normal page slugs such as `/about/`.
- `blogIndex` owns `/stories/`.
- `post` owns `/stories/<slug>/`.
- `category` owns `/stories/category/<slug>/`.
- `redirect` maps an old path to routed content or an external URL.
- `clinic` owns `/go/<code>` for a clinic that hands out labels: the
  Website's proxy sends it to the general page for clinics, or shows the
  clinic's own page there (see `docs/adr/0004-a-clinic-is-its-own-document.md`).

## Shared content

- `settings`, `navigation`, `footer`, and `blogPostSettings` are global
  documents. With `homePage` and `blogIndex`, they are singletons: the Studio
  keeps exactly one of each (`studio/singletons.ts`).
- `clinicSettings` (Studio "Clinics", "Clinic settings") is the singleton with the
  wording of every clinic's label sheet and the general page for clinics.
  Every field has a default, today's text and `/go/doctor`, which the Studio
  and the Website use while the document or a field is missing
  (`shared/clinic-settings.ts`).
- `author`, `faq`, `faqCategory`, `teamMember`, and `testimonial` are reusable
  records.
- Pages compose top-level sections through their `blocks` array.

## Page Builder sections

`studio/schemas/blocks/page-builder.ts` decides which sections each page type
accepts.

- On every page type (content sections): `richTextBlock`, `benefitCards`,
  `storyFeature`, `imageCollageFeature`, `featureCards`, `stackedFeatureRows`,
  `latestArticles`, `faqAccordion`, `teamMembers`, `ctaBanner`,
  `stackedTimeline`, `packingChecklist`, `bigImageList`, `directorCta`,
  `largeSlides`, `headingImage`, `quoteWall`, `wordSwap`, `flipCards`,
  `photoStrip`, `pricingTiers`, `tiltedFeatureCards`, `ringPhotoBenefits`,
  `dateCards`, `quoteTrack`, `bentoCollage`, `nudgeBanner`, `photoBanner`.
- `innerHero` on pages and the blog index.
- `faqHub` on pages only.
- `homeHero` on the home page and on pages, not on the blog index.

Several sections still carry names from the copied code base. They are
presentation layouts, not topics; use them for any content that fits their
fields.

## Removed from the copied model

The copied code base had more types. These were removed because Setebaid does
not use them; bring one back only if the site map needs it:

- Document types: `activity`, `facility`, `facilitiesMap`, `season`,
  `seasonsConfig`.
- Page Builder sections: `activitySchedule`, `activityCatalogue`,
  `facilitiesMapSection`, `datesRatesSection`.

## Page Builder path

Each section has one shared `_type` across its Studio schema, Page Builder registration, GROQ projection, generated TypeScript type, and React renderer. See `docs/agents/page-builder.md` for the extension steps.

Sanity owns authored content. The repository owns schemas, queries, rendering, routing rules, and generated types.

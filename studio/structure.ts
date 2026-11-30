import {
  Files,
  BookMarked,
  FileText,
  User,
  ListCollapse,
  Filter,
  FolderTree,
  Quote,
  Menu,
  Settings,
  Settings2,
  PanelBottom,
  Tag,
  House,
  TrendingUpDown,
  PanelRight,
  Stethoscope,
  SlidersHorizontal,
  FilePenLine,
  Newspaper,
} from "lucide-react";
import type { StructureResolver } from "sanity/structure";

import {
  CLINIC_SETTINGS_ID,
  DEFAULT_CLINIC_GENERAL_PAGE_SLUG,
} from "../shared/clinic-settings.ts";

// The page every clinic page follows: the one chosen in Clinic settings
// (published first, then its draft), or the standard general page.
const CLINIC_GENERAL_PAGE_ID_QUERY = `coalesce(
  *[_id == $settingsId][0].generalPage._ref,
  *[_id == "drafts." + $settingsId][0].generalPage._ref,
  *[_type == "page" && slug.current == $defaultSlug][0]._id
)`;

export const structure: StructureResolver = (S, context) =>
  S.list()
    .title("Content")
    .items([
      S.listItem()
        .title("Home Page")
        .icon(House)
        .child(
          S.editor()
            .id("homePage")
            .schemaType("homePage")
            .documentId("homePage")
        ),
      S.divider(),
      S.listItem()
        .title("Pages")
        .icon(Files)
        .schemaType("page")
        .child(
          S.documentTypeList("page")
            .title("Pages")
            .defaultOrdering([{ field: "title", direction: "asc" }])
        ),
      S.listItem()
        .title("Newsletters")
        .icon(Newspaper)
        .schemaType("newsletter")
        .child(
          S.documentTypeList("newsletter")
            .title("Newsletters")
            .defaultOrdering([{ field: "issueDate", direction: "desc" }])
        ),
      S.listItem()
        .title("Blog")
        .icon(BookMarked)
        .child(
          S.list()
            .title("Blog")
            .items([
              S.listItem()
                .title("Blog Index")
                .icon(BookMarked)
                .child(
                  S.editor()
                    .id("blogIndex")
                    .schemaType("blogIndex")
                    .documentId("blogIndex")
                ),
              S.listItem()
                .title("Blog Post Settings")
                .icon(PanelRight)
                .child(
                  S.editor()
                    .id("blogPostSettings")
                    .schemaType("blogPostSettings")
                    .documentId("blogPostSettings")
                ),
              S.divider(),
              S.listItem()
                .title("Blog Posts")
                .icon(FileText)
                .schemaType("post")
                .child(
                  S.documentTypeList("post")
                    .title("Blog Posts")
                    .defaultOrdering([
                      { field: "_createdAt", direction: "desc" },
                    ])
                ),
              S.listItem()
                .title("Categories")
                .icon(Tag)
                .schemaType("category")
                .child(
                  S.documentTypeList("category")
                    .title("Categories")
                    .defaultOrdering([{ field: "title", direction: "asc" }])
                ),
              S.listItem()
                .title("Authors")
                .icon(User)
                .schemaType("author")
                .child(
                  S.documentTypeList("author")
                    .title("Authors")
                    .defaultOrdering([{ field: "name", direction: "asc" }])
                ),
            ])
        ),
      S.listItem()
        .title("FAQs")
        .icon(ListCollapse)
        .child(
          S.list()
            .title("FAQs")
            .items([
              S.listItem()
                .title("All FAQs")
                .icon(ListCollapse)
                .schemaType("faq")
                .child(
                  S.documentTypeList("faq")
                    .title("All FAQs")
                    .defaultOrdering([{ field: "title", direction: "asc" }])
                ),
              S.listItem()
                .title("FAQs by category")
                .icon(Filter)
                .child(
                  S.documentTypeList("faqCategory")
                    .title("FAQs by category")
                    .defaultOrdering([{ field: "order", direction: "asc" }])
                    .child((categoryId) =>
                      S.documentList()
                        .title("FAQs")
                        .schemaType("faq")
                        .filter('_type == "faq" && category._ref == $categoryId')
                        .params({ categoryId })
                        .defaultOrdering([
                          { field: "order", direction: "asc" },
                          { field: "title", direction: "asc" },
                        ])
                    )
                ),
              S.divider(),
              S.listItem()
                .title("FAQ categories")
                .icon(FolderTree)
                .schemaType("faqCategory")
                .child(
                  S.documentTypeList("faqCategory")
                    .title("FAQ categories")
                    .defaultOrdering([{ field: "order", direction: "asc" }])
                ),
            ])
        ),
      S.listItem()
        .title("Testimonials")
        .icon(Quote)
        .schemaType("testimonial")
        .child(
          S.documentTypeList("testimonial")
            .title("Testimonials")
            .defaultOrdering([{ field: "name", direction: "asc" }])
        ),
      S.listItem()
        .title("Redirects")
        .icon(TrendingUpDown)
        .schemaType("redirect")
        .child(
          S.documentTypeList("redirect")
            .title("Redirects")
            .defaultOrdering([{ field: "source.current", direction: "asc" }])
        ),
      // A clinic hands out labels whose QR code opens /go/<code>; its
      // document offers the QR code and the label sheet for download. The
      // settings hold the wording on every label and the general page.
      S.listItem()
        .id("clinics")
        .title("Clinics")
        .icon(Stethoscope)
        .child(
          S.list()
            .title("Clinics")
            .items([
              S.listItem()
                .id("clinicsList")
                .title("Clinics list")
                .icon(Stethoscope)
                .child(
                  S.documentTypeList("clinic")
                    .title("Clinics list")
                    .defaultOrdering([{ field: "name", direction: "asc" }])
                ),
              // A shortcut to the page that clinics without their own page
              // land on, and that every clinic's own page shows under its
              // message. It opens whichever page Clinic settings names.
              S.listItem()
                .id("clinicGeneralPage")
                .title("General page for clinics")
                .icon(FilePenLine)
                .child(async () => {
                  const id = await context
                    .getClient({ apiVersion: "2026-03-23" })
                    .fetch<string | null>(
                      CLINIC_GENERAL_PAGE_ID_QUERY,
                      {
                        settingsId: CLINIC_SETTINGS_ID,
                        defaultSlug: DEFAULT_CLINIC_GENERAL_PAGE_SLUG,
                      },
                      { perspective: "raw" },
                    );
                  if (!id) {
                    return S.component(() => null)
                      .id("clinicGeneralPageMissing")
                      .title("No general page for clinics is set. Choose one in Clinic settings.");
                  }
                  return S.document()
                    .schemaType("page")
                    .documentId(id.replace(/^drafts\./, ""));
                }),
              S.listItem()
                .id("clinicSettings")
                .title("Clinic settings")
                .icon(SlidersHorizontal)
                .child(
                  S.editor()
                    .id("clinicSettings")
                    .schemaType("clinicSettings")
                    .documentId("clinicSettings")
                ),
            ])
        ),
      S.divider(),
      S.listItem()
        .title("Site Configuration")
        .icon(Settings2)
        .child(
          S.list()
            .title("Site Configuration")
            .items([
              S.listItem()
                .title("Navigation")
                .icon(Menu)
                .child(
                  S.editor()
                    .id("navigation")
                    .schemaType("navigation")
                    .documentId("navigation")
                ),
              S.listItem()
                .title("Footer")
                .icon(PanelBottom)
                .child(
                  S.editor()
                    .id("footer")
                    .schemaType("footer")
                    .documentId("footer")
                ),
              S.listItem()
                .title("Global Settings")
                .icon(Settings)
                .child(
                  S.editor()
                    .id("settings")
                    .schemaType("settings")
                    .documentId("settings")
                ),
            ])
        ),
    ]);

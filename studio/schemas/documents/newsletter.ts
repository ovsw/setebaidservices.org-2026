import { defineField, defineType } from "sanity";
import { Newspaper } from "lucide-react";
import meta from "../blocks/shared/meta";
import { hiddenField, withHiddenMarker } from "../blocks/shared/hidden";
import { blocksField } from "../blocks/page-builder";
import { uniqueRoutedSlug } from "../validation/routed-slug";

/**
 * One newsletter issue: the web version, built from Page Builder sections
 * like a page, at /newsletter/<slug>, with the printed issue as a PDF the
 * reader can download from the opening section.
 */
export default defineType({
  name: "newsletter",
  type: "document",
  title: "Newsletter",
  icon: Newspaper,
  orderings: [
    {
      title: "Issue date (newest)",
      name: "issueDateDesc",
      by: [{ field: "issueDate", direction: "desc" }],
    },
    {
      title: "Issue date (oldest)",
      name: "issueDateAsc",
      by: [{ field: "issueDate", direction: "asc" }],
    },
    {
      title: "Title (A–Z)",
      name: "titleAsc",
      by: [{ field: "title", direction: "asc" }],
    },
  ],
  preview: {
    select: {
      title: "title",
      issueDate: "issueDate",
      slug: "slug.current",
      hidden: "hidden",
    },
    prepare: ({ title, issueDate, slug, hidden }) => ({
      title,
      subtitle: withHiddenMarker(
        [issueDate, slug ? `/newsletter/${slug}` : null].filter(Boolean).join(" · "),
        hidden,
      ),
    }),
  },
  groups: [
    { name: "content", title: "Content", default: true },
    { name: "seo", title: "SEO" },
    { name: "settings", title: "Settings" },
  ],
  fields: [
    defineField({
      name: "title",
      type: "string",
      group: "content",
      description: "The issue's name, for example “Fall 2026 Newsletter”.",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "issueDate",
      title: "Issue date",
      type: "date",
      group: "content",
      description: "When this issue came out. Newsletters are listed newest first.",
      options: { dateFormat: "MMMM D, YYYY" },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "text",
      rows: 3,
      group: "content",
      description: "A sentence or two on what is in this issue.",
    }),
    defineField({
      name: "pdf",
      title: "PDF version",
      type: "file",
      group: "content",
      description:
        "The printed issue. It becomes the “Download the PDF” button in the page's opening section, after that section's own buttons. Replace the file here to change what the button opens.",
      options: { accept: "application/pdf" },
    }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      group: "settings",
      description: "The issue's address: /newsletter/<slug>.",
      options: {
        source: "title",
        maxLength: 96,
      },
      validation: (Rule) => Rule.required().custom(uniqueRoutedSlug),
    }),
    hiddenField,
    blocksField,
    meta,
  ],
});

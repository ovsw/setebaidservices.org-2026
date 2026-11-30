import { TrendingUpDown } from "lucide-react";
import { defineField, defineType } from "sanity";

import { getPresentationPath } from "../../presentation/routes";
import {
  validateRedirectDestinationReference,
  validateRedirectSource,
  validateRedirectTag,
} from "../validation/redirect-rules";

export default defineType({
  name: "redirect",
  title: "Redirect",
  type: "document",
  icon: TrendingUpDown,
  description:
    "Send an old internal path or a printed QR address to a current page. It is live a few minutes after you publish.",
  fields: [
    defineField({
      name: "status",
      title: "Status",
      type: "string",
      description: "Enable or disable this redirect.",
      options: {
        list: [
          { title: "Active", value: "active" },
          { title: "Inactive", value: "inactive" },
        ],
        layout: "radio",
      },
      initialValue: "active",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "source",
      title: "Source",
      type: "slug",
      description:
        "The old internal path, starting with /. For a QR redirect, the printed address, starting with /go/.",
      validation: (Rule) => [
        Rule.required(),
        Rule.custom(validateRedirectSource),
      ],
    }),
    defineField({
      name: "destinationReference",
      title: "Destination",
      type: "reference",
      description: "Select the published page visitors should reach.",
      to: [
        { type: "homePage" },
        { type: "page" },
        { type: "post" },
        { type: "category" },
        { type: "blogIndex" },
      ],
      validation: (Rule) =>
        Rule.required().custom(validateRedirectDestinationReference),
    }),
    defineField({
      name: "destination",
      title: "Destination path (legacy)",
      type: "slug",
      deprecated: {
        reason: "Redirect destinations now use the Destination page selector.",
      },
      readOnly: true,
      hidden: ({ document, value }) =>
        !value || Boolean(document?.destinationReference),
      initialValue: undefined,
    }),
    defineField({
      name: "utmSource",
      title: "Source name",
      type: "string",
      description:
        "For a QR redirect only: the name of the printed card, for example chop-nurses. " +
        "Visitors arrive tagged with it and with medium qr-card (or email, see below). " +
        "A QR redirect is always temporary (302), so you can change its destination later.",
      validation: (Rule) => Rule.custom(validateRedirectTag("utmSource")),
    }),
    defineField({
      name: "utmMedium",
      title: "Where the address is used",
      type: "string",
      description:
        "For a QR redirect only. Choose \"A link in an email\" when people click the address " +
        "in an email: they arrive tagged with medium email, and their visits are not counted as scans.",
      options: {
        list: [
          { title: "A printed QR code", value: "qr-card" },
          { title: "A link in an email", value: "email" },
        ],
        layout: "radio",
      },
      hidden: ({ document }) => !document?.utmSource,
    }),
    defineField({
      name: "utmCampaign",
      title: "Campaign tag",
      type: "string",
      description: "For a QR redirect only: the season, for example fall-2026-events.",
      validation: (Rule) => Rule.custom(validateRedirectTag("utmCampaign")),
    }),
    defineField({
      name: "clinic",
      title: "Clinic",
      type: "object",
      description:
        "For a clinic's QR label only. The source name is the clinic's code and the address is /go/ and the code. " +
        "Without a page of its own, a clinic points to the generic clinic page, /go/doctor. " +
        "Clinics usually come from the clinic spreadsheet (pnpm clinics:import).",
      options: { collapsible: true, collapsed: false },
      hidden: ({ document, value }) => !value && !document?.utmSource,
      fields: [
        defineField({
          name: "name",
          title: "Clinic name",
          type: "string",
          description: "Printed on the label and shown to families who scan it.",
          validation: (Rule) => Rule.required().max(80),
        }),
        defineField({
          name: "message",
          title: "Message",
          type: "text",
          rows: 3,
          description:
            "Optional. Shown to families who scan this clinic's label, above the page they land on.",
          validation: (Rule) => Rule.max(280),
        }),
        defineField({
          name: "labelCount",
          title: "Labels to print",
          type: "number",
          description: "How many labels the label sheet prints for this clinic. Six fill one sheet.",
          initialValue: 6,
          validation: (Rule) => Rule.integer().min(1).max(600),
        }),
      ],
    }),
    defineField({
      name: "permanent",
      title: "Redirect type",
      type: "string",
      description: "Use 301 for a permanent move or 302 for a temporary one.",
      options: {
        list: [
          { title: "Permanent (301)", value: "true" },
          { title: "Temporary (302)", value: "false" },
        ],
        layout: "radio",
      },
      initialValue: "true",
      hidden: ({ document }) => Boolean(document?.utmSource),
      validation: (Rule) => Rule.required(),
    }),
  ],
  preview: {
    select: {
      destinationId: "destinationReference._id",
      destinationSlug: "destinationReference.slug.current",
      destinationType: "destinationReference._type",
      legacyDestination: "destination.current",
      permanent: "permanent",
      source: "source.current",
      status: "status",
      utmMedium: "utmMedium",
      utmSource: "utmSource",
      clinicName: "clinic.name",
    },
    prepare: ({
      destinationId,
      destinationSlug,
      destinationType,
      legacyDestination,
      permanent,
      source,
      status,
      utmMedium,
      utmSource,
      clinicName,
    }) => {
      const destination =
        getPresentationPath(
          destinationType,
          destinationSlug ??
            (destinationId === "homePage" || destinationId === "blogIndex"
              ? null
              : undefined),
        ) ?? legacyDestination;

      return {
        title: `${source || "Untitled"} → ${destination || "Untitled"}`,
        subtitle: utmSource
          ? `${utmMedium === "email" ? "Email link" : "QR"} ${utmSource}, 302 temporary, ${status || "inactive"}`
          : `${permanent === "false" ? "302 temporary" : "301 permanent"}, ${status || "inactive"}`,
        media: TrendingUpDown,
      };
    },
  },
});

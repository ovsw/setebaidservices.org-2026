import { defineArrayMember, defineField, defineType } from "sanity";
import { Stethoscope } from "lucide-react";

import {
  CLINIC_CODE_MAX_LENGTH,
  CLINIC_MESSAGE_MAX_LENGTH,
  CLINIC_NAME_MAX_LENGTH,
  clinicCodeFromName,
  clinicMessageLength,
  clinicPath,
} from "../../../shared/clinics.ts";
import { ClinicCodeInput } from "../../clinics/clinic-code-input";
import { validateClinicCode } from "../validation/clinic-code";
import { requiredText } from "../validation/required-text";

/**
 * A doctor's office or clinic that hands out Camp Setebaid labels. Its label
 * prints the QR code for /go/<code>. With its own page, that address shows
 * the general page for clinics (Clinic settings) with the clinic's name and
 * message on top; without, it sends families to that page. Either way the
 * visit counts for the clinic. See docs/adr/0004-a-clinic-is-its-own-document.md.
 */
export default defineType({
  name: "clinic",
  title: "Clinic",
  type: "document",
  icon: Stethoscope,
  fields: [
    defineField({
      name: "name",
      title: "Clinic name",
      type: "string",
      description: "As families know it. It shows on the clinic's own page.",
      validation: (Rule) =>
        requiredText(Rule, "Write the clinic's name").max(CLINIC_NAME_MAX_LENGTH),
    }),
    defineField({
      name: "code",
      title: "Short code for its address",
      type: "slug",
      description:
        "The end of the clinic's address, setebaidservices.org/go/<code>, and the name its " +
        "visits have on the team dashboard. Made from the name; change it only before the " +
        "labels are printed, because a printed QR code keeps the old address.",
      options: {
        source: "name",
        maxLength: CLINIC_CODE_MAX_LENGTH,
        slugify: (input: string) => clinicCodeFromName(input),
      },
      components: { input: ClinicCodeInput },
      validation: (Rule) =>
        Rule.required().error("Generate the code from the name").custom(validateClinicCode),
    }),
    defineField({
      name: "hasOwnPage",
      title: "This clinic has its own page",
      type: "boolean",
      initialValue: false,
      description:
        "On: its address shows a page with the clinic's name and the message below, above " +
        "the content of the general page for clinics (set in Clinic settings). Off: its " +
        "address goes to that general page. The QR code is the same either way.",
    }),
    defineField({
      name: "message",
      title: "Message for the clinic's own page",
      type: "array",
      description:
        "Setebaid's note to this clinic's families, written as Setebaid speaking. It shows in a " +
        "card at the top of the clinic's page, signed \"The Setebaid team\". It can use bold, italics, " +
        `links and lists. At most ${CLINIC_MESSAGE_MAX_LENGTH.toLocaleString("en-US")} characters.`,
      // Paragraphs only: no headings, quotes or images, because the message
      // sits under the clinic's name, the band's only heading.
      of: [
        defineArrayMember({
          name: "block",
          type: "block",
          styles: [{ title: "Normal", value: "normal" }],
          lists: [
            { title: "Bulleted list", value: "bullet" },
            { title: "Numbered list", value: "number" },
          ],
          marks: {
            annotations: [defineArrayMember({ type: "customLink" })],
            decorators: [
              { title: "Bold", value: "strong" },
              { title: "Italic", value: "em" },
            ],
          },
        }),
      ],
      hidden: ({ document }) => !document?.hasOwnPage,
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const length = clinicMessageLength(value);
          if (length > CLINIC_MESSAGE_MAX_LENGTH) {
            return `Use at most ${CLINIC_MESSAGE_MAX_LENGTH.toLocaleString("en-US")} characters; the message has ${length.toLocaleString("en-US")}`;
          }
          const document = context.document as { hasOwnPage?: boolean } | undefined;
          if (!document?.hasOwnPage) return true;
          return length > 0
            ? true
            : "Write the message for the clinic's own page, or turn the own page off";
        }),
    }),
  ],
  orderings: [
    { title: "Clinic name", name: "nameAsc", by: [{ field: "name", direction: "asc" }] },
  ],
  preview: {
    select: { name: "name", code: "code.current", hasOwnPage: "hasOwnPage" },
    prepare: ({ name, code, hasOwnPage }) => ({
      title: name || "Unnamed clinic",
      subtitle: `${code ? clinicPath(code) : "No code yet"}, ${
        hasOwnPage ? "own page" : "general page"
      }`,
    }),
  },
});

import { defineField, defineType } from "sanity";
import { Stethoscope } from "lucide-react";

import {
  CLINIC_CATCH_ALL_PATH,
  CLINIC_CODE_MAX_LENGTH,
  CLINIC_MESSAGE_MAX_LENGTH,
  CLINIC_NAME_MAX_LENGTH,
  clinicCodeFromName,
  clinicPath,
} from "../../../shared/clinics.ts";
import { ClinicCodeInput } from "../../clinics/clinic-code-input";
import { validateClinicCode } from "../validation/clinic-code";
import { requiredText } from "../validation/required-text";

/**
 * A doctor's office or clinic that hands out Camp Setebaid labels. Its label
 * prints the QR code for /go/<code>. With its own page, that address shows
 * the catch-all clinic page with the clinic's name and message on top;
 * without, it sends families to the catch-all clinic page. Either way the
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
        `On: its address shows a page with the clinic's name and the message below, above ` +
        `the content of ${CLINIC_CATCH_ALL_PATH}. Off: its address goes to the catch-all ` +
        `clinic page, ${CLINIC_CATCH_ALL_PATH}. The QR code is the same either way.`,
    }),
    defineField({
      name: "message",
      title: "Message for the clinic's own page",
      type: "text",
      rows: 4,
      description: "Shown under the clinic's name at the top of its own page.",
      hidden: ({ document }) => !document?.hasOwnPage,
      validation: (Rule) =>
        Rule.max(CLINIC_MESSAGE_MAX_LENGTH).custom((value, context) => {
          const document = context.document as { hasOwnPage?: boolean } | undefined;
          if (!document?.hasOwnPage) return true;
          return typeof value === "string" && value.trim()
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
        hasOwnPage ? "own page" : "catch-all page"
      }`,
    }),
  },
});

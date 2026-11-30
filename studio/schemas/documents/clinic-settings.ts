import { defineField, defineType } from "sanity";
import { SlidersHorizontal } from "lucide-react";

import {
  CLINIC_LABEL_DEFAULTS,
  CLINIC_LABEL_MAX_LENGTHS,
  DEFAULT_CLINIC_GENERAL_PAGE_PATH,
  DEFAULT_CLINIC_GENERAL_PAGE_SLUG,
  type ClinicLabelCamp,
  CLINIC_MESSAGE_SIGNATURE_MAX_LENGTH,
  DEFAULT_CLINIC_MESSAGE_SIGNATURE,
} from "../../../shared/clinic-settings.ts";

const LIMITS = CLINIC_LABEL_MAX_LENGTHS;
const DEFAULTS = CLINIC_LABEL_DEFAULTS;

function emptyMeansStandard(standard: string) {
  return `Leave it empty to print the standard text, "${standard}".`;
}

function labelText({
  name,
  title,
  description,
  max,
  standard,
  rows,
  nested,
}: {
  name: string;
  title: string;
  description: string;
  max: number;
  standard: string;
  rows?: number;
  /** A field inside an object: field groups exist only on the document. */
  nested?: boolean;
}) {
  return defineField({
    name,
    title,
    type: rows ? "text" : "string",
    ...(rows ? { rows } : {}),
    ...(nested ? {} : { group: "labels" }),
    description: `${description} At most ${max} characters. ${emptyMeansStandard(standard)}`,
    validation: (Rule) => Rule.max(max),
  });
}

function campField(name: string, title: string, which: string, standard: ClinicLabelCamp) {
  return defineField({
    name,
    title,
    type: "object",
    group: "labels",
    description: `The ${which} of the two camp columns on the label.`,
    options: { collapsible: false },
    fields: [
      labelText({
        name: "name",
        title: "Camp name",
        description: "In bold at the top of the column.",
        max: LIMITS.campName,
        nested: true,
        standard: standard.name,
      }),
      labelText({
        name: "subLine",
        title: "Line under the camp name",
        description: "Where or what the camp is. It may take two short lines.",
        max: LIMITS.campSubLine,
        nested: true,
        standard: standard.subLine,
      }),
      labelText({
        name: "ages",
        title: "Ages",
        description: "Who the camp is for.",
        max: LIMITS.campAges,
        nested: true,
        standard: standard.ages,
      }),
    ],
  });
}

/**
 * Clinic settings: the wording printed on every clinic's label sheet and the
 * general page for clinics. Each field falls back to today's text when it is
 * empty, and the whole document is optional (shared/clinic-settings.ts).
 */
export default defineType({
  name: "clinicSettings",
  title: "Clinic settings",
  type: "document",
  icon: SlidersHorizontal,
  description: "The wording on every clinic's labels, and the general page for clinics.",
  groups: [
    { name: "labels", title: "Label wording", default: true },
    { name: "website", title: "Website" },
  ],
  fields: [
    labelText({
      name: "seasonLine",
      title: "Season line",
      description: "Printed above each label, for example the camp year.",
      max: LIMITS.seasonLine,
      standard: DEFAULTS.seasonLine,
    }),
    labelText({
      name: "careTeamLeadIn",
      title: "Words before the clinic's name",
      description:
        "The small line at the top of the label. The clinic's own name is printed under it " +
        "automatically.",
      max: LIMITS.careTeamLeadIn,
      standard: DEFAULTS.careTeamLeadIn,
    }),
    labelText({
      name: "scanPrompt",
      title: "Line beside the QR code",
      description: "Tells families what they get when they scan.",
      max: LIMITS.scanPrompt,
      standard: DEFAULTS.scanPrompt,
    }),
    defineField({
      name: "scanPromptHighlight",
      title: "Highlighted words in the line beside the QR code",
      type: "string",
      group: "labels",
      description:
        "Words from the line above, copied exactly, to underline in yellow. Leave it empty " +
        `for no highlight. At most ${LIMITS.scanPromptHighlight} characters.`,
      validation: (Rule) =>
        Rule.max(LIMITS.scanPromptHighlight).custom((value, context) => {
          const highlight = typeof value === "string" ? value.trim() : "";
          if (!highlight) return true;
          const document = context.document as { scanPrompt?: string } | undefined;
          const line = document?.scanPrompt?.trim() || DEFAULTS.scanPrompt;
          return line.includes(highlight)
            ? true
            : "These words are not in the line beside the QR code, so nothing would be highlighted";
        }),
    }),
    campField("firstCamp", "First camp (left column)", "left", DEFAULTS.firstCamp),
    campField("secondCamp", "Second camp (right column)", "right", DEFAULTS.secondCamp),
    labelText({
      name: "datesAndPlace",
      title: "Dates and place",
      description: "One line under the camps, in bold.",
      max: LIMITS.datesAndPlace,
      standard: DEFAULTS.datesAndPlace,
    }),
    labelText({
      name: "closingSentence",
      title: "Closing sentence",
      description: "The last lines of the label. It may take up to three short lines.",
      max: LIMITS.closingSentence,
      standard: DEFAULTS.closingSentence,
      rows: 2,
    }),
    defineField({
      name: "messageSignature",
      title: "Signature under a clinic's message",
      type: "string",
      group: "website",
      description:
        "Who signs the note at the top of a clinic's own page. It shows in handwriting under " +
        `the message. At most ${CLINIC_MESSAGE_SIGNATURE_MAX_LENGTH} characters. Leave it empty to use ` +
        `"${DEFAULT_CLINIC_MESSAGE_SIGNATURE}".`,
      placeholder: `e.g. ${DEFAULT_CLINIC_MESSAGE_SIGNATURE}`,
      validation: (Rule) => Rule.max(CLINIC_MESSAGE_SIGNATURE_MAX_LENGTH),
    }),
    defineField({
      name: "generalPage",
      title: "General page for clinics",
      type: "reference",
      to: [{ type: "page" }],
      group: "website",
      description:
        "Where a clinic without its own page sends families, and the page whose content a " +
        "clinic's own page shows under its message. Choose a published page. Changing it " +
        "needs no new labels: the QR codes stay the same. Leave it empty to use " +
        `${DEFAULT_CLINIC_GENERAL_PAGE_PATH}.`,
    }),
  ],
  // Today's wording and page, so a new settings document changes nothing until edited.
  initialValue: async (_params, context) => {
    const pageId: string | null = await context
      .getClient({ apiVersion: "2026-03-23" })
      .fetch(
        `*[_type == "page" && slug.current == $slug && !(_id in path("drafts.**"))][0]._id`,
        { slug: DEFAULT_CLINIC_GENERAL_PAGE_SLUG },
      )
      .catch(() => null);
    return {
      ...structuredClone(DEFAULTS),
      messageSignature: DEFAULT_CLINIC_MESSAGE_SIGNATURE,
      ...(pageId ? { generalPage: { _type: "reference", _ref: pageId } } : {}),
    };
  },
  preview: {
    prepare: () => ({ title: "Clinic settings" }),
  },
});

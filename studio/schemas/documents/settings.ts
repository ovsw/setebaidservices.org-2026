import {
  CalendarOff,
  Clock,
  Contact,
  Globe2,
  ImageIcon,
  Settings,
} from "lucide-react";
import {
  defineArrayMember,
  defineField,
  defineType,
  type StringRule,
} from "sanity";

const socialLink = defineType({
  name: "socialLink",
  title: "Social link",
  type: "object",
  icon: Globe2,
  fields: [
    defineField({
      name: "label",
      type: "string",
      description: "The network or community name shown to visitors.",
    }),
    defineField({
      name: "url",
      type: "url",
      validation: (rule) =>
        rule.required().uri({ scheme: ["http", "https"] }),
    }),
  ],
  preview: { select: { title: "label", subtitle: "url" } },
});

const contactDetails = defineType({
  name: "contactDetails",
  title: "Contact details",
  type: "object",
  icon: Contact,
  fields: [
    defineField({ name: "email", type: "email" }),
    defineField({
      name: "phone",
      type: "string",
      description: "Include the country or area code visitors should dial.",
    }),
    defineField({
      name: "addressLines",
      title: "Address",
      type: "array",
      of: [defineArrayMember({ type: "string" })],
      validation: (rule) => rule.max(4),
    }),
  ],
});

const WEEKDAYS = [
  { title: "Monday", value: "mon" },
  { title: "Tuesday", value: "tue" },
  { title: "Wednesday", value: "wed" },
  { title: "Thursday", value: "thu" },
  { title: "Friday", value: "fri" },
  { title: "Saturday", value: "sat" },
  { title: "Sunday", value: "sun" },
];

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const CLOCK_MESSAGE = "Use 24-hour time, for example 10:00 or 15:00";

function clockRules(rule: StringRule) {
  return [rule.required(), rule.regex(CLOCK).error(CLOCK_MESSAGE)];
}

/** "2026-11-26" as "Nov 26, 2026"; the day string is read as a calendar day. */
function dayLabel(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? day
    : date.toLocaleDateString("en-US", {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}

const officeHoursPeriod = defineType({
  name: "officeHoursPeriod",
  title: "Opening hours",
  type: "object",
  icon: Clock,
  fields: [
    defineField({
      name: "days",
      title: "Days",
      type: "array",
      description: "The days the office keeps these hours.",
      of: [defineArrayMember({ type: "string" })],
      options: { list: WEEKDAYS, layout: "grid" },
      validation: (rule) => rule.required().min(1).unique(),
    }),
    defineField({
      name: "opens",
      title: "Opens",
      type: "string",
      description: "Eastern time, 24-hour clock, for example 10:00.",
      validation: clockRules,
    }),
    defineField({
      name: "closes",
      title: "Closes",
      type: "string",
      description: "Eastern time, 24-hour clock, for example 15:00 for 3 p.m.",
      validation: (rule) => [
        ...clockRules(rule),
        rule.custom((closes, context) => {
          const opens = (context.parent as { opens?: string } | undefined)?.opens;
          if (!closes || !opens || !CLOCK.test(closes) || !CLOCK.test(opens)) return true;
          return closes > opens ? true : "The closing time must be later than the opening time";
        }),
      ],
    }),
  ],
  preview: {
    select: { days: "days", opens: "opens", closes: "closes" },
    prepare: ({ days, opens, closes }) => {
      const chosen = Array.isArray(days) ? days : [];
      const names = WEEKDAYS.filter((day) => chosen.includes(day.value)).map((day) =>
        day.title.slice(0, 3),
      );
      return {
        title: names.length ? names.join(", ") : "No days chosen",
        subtitle: `${opens || "--:--"}–${closes || "--:--"}`,
      };
    },
  },
});

const officeClosure = defineType({
  name: "officeClosure",
  title: "Closed day",
  type: "object",
  icon: CalendarOff,
  fields: [
    defineField({
      name: "from",
      title: "First closed day",
      type: "date",
      options: { dateFormat: "MMMM D, YYYY" },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "to",
      title: "Last closed day",
      type: "date",
      description:
        "Leave empty when the office is closed for a single day. Must not be before the first closed day.",
      options: { dateFormat: "MMMM D, YYYY" },
      validation: (rule) =>
        rule.custom((to, context) => {
          const from = (context.parent as { from?: string } | undefined)?.from;
          return !to || !from || to >= from
            ? true
            : "The last closed day must not be before the first closed day";
        }),
    }),
    defineField({
      name: "reason",
      title: "Reason",
      type: "string",
      description:
        "Optional. Shown on the sign, for example “Thanksgiving”: the sign then reads “Closed today for Thanksgiving”.",
    }),
  ],
  preview: {
    select: { from: "from", to: "to", reason: "reason" },
    prepare: ({ from, to, reason }) => {
      const days = from
        ? to && to !== from
          ? `${dayLabel(from)} to ${dayLabel(to)}`
          : dayLabel(from)
        : "No date chosen";
      return reason ? { title: reason, subtitle: days } : { title: days };
    },
  },
});

const settings = defineType({
  name: "settings",
  title: "Global Settings",
  type: "document",
  icon: Settings,
  groups: [
    { name: "identity", title: "Identity", default: true },
    { name: "contact", title: "Contact" },
    { name: "seo", title: "Search & sharing" },
  ],
  fields: [
    defineField({
      name: "siteName",
      title: "Site name",
      type: "string",
      group: "identity",
    }),
    defineField({
      name: "logo",
      title: "Logo",
      type: "object",
      icon: ImageIcon,
      group: "identity",
      description:
        "Optional. When no logo is supplied, the header uses the site name as text.",
      fields: [
        defineField({
          name: "light",
          title: "For light backgrounds",
          type: "image",
          options: { hotspot: true },
        }),
        defineField({
          name: "dark",
          title: "For dark backgrounds",
          type: "image",
          options: { hotspot: true },
        }),
      ],
    }),
    defineField({
      name: "contact",
      type: "contactDetails",
      group: "contact",
    }),
    defineField({
      name: "socialLinks",
      title: "Social links",
      type: "array",
      group: "contact",
      of: [defineArrayMember({ type: "socialLink" })],
      validation: (rule) => rule.unique(),
    }),
    defineField({
      name: "officeHours",
      title: "Office hours",
      type: "object",
      icon: Clock,
      group: "contact",
      description:
        "Optional. The footer’s “Open now” sign and its hours line are written from these fields. Leave empty to show no sign.",
      fields: [
        defineField({
          name: "weekly",
          title: "Weekly hours",
          type: "array",
          description:
            "When the office is open in a normal week, in Eastern time. Add a second row for days with different hours.",
          of: [defineArrayMember({ type: "officeHoursPeriod" })],
        }),
        defineField({
          name: "closedDays",
          title: "Closed days",
          type: "array",
          description:
            "Holidays and other days the office is closed. On these days the sign says the office is closed.",
          of: [defineArrayMember({ type: "officeClosure" })],
        }),
      ],
    }),
    defineField({
      name: "seoDescription",
      title: "Site-wide description",
      type: "text",
      rows: 3,
      group: "seo",
      description:
        "Optional. The last fallback for search results and shared links, used when a page has neither an SEO description nor a content description.",
    }),
    defineField({
      name: "seoImage",
      title: "Site sharing image",
      type: "image",
      group: "seo",
      description:
        "Optional. Shown on shared links only when a page's Generated sharing card is unavailable. Shared links show this image at 1200 × 630, so set the crop and hotspot to keep the important part visible.",
      options: { hotspot: true },
      fields: [
        defineField({
          name: "alt",
          title: "Alternative text",
          type: "string",
          description:
            "Optional. Describes the image for people who cannot see it. When empty, the page title is used.",
        }),
      ],
    }),
  ],
  preview: {
    select: { media: "logo.light", title: "siteName" },
    prepare: ({ media, title }) => ({
      title: title || "Global Settings",
      subtitle: "Site identity and contact details",
      media,
    }),
  },
});

export const settingsSchemaTypes = [
  socialLink,
  contactDetails,
  officeHoursPeriod,
  officeClosure,
];

export default settings;

import { PortableText, type PortableTextComponents, type PortableTextProps } from "@portabletext/react";
import { stegaClean } from "next-sanity";

import { DEFAULT_CLINIC_MESSAGE_SIGNATURE } from "../../shared/clinic-settings";

import { createCustomLinkMarkRenderer } from "@/components/portable-text/custom-link-mark";
import { simpleRichTextComponents } from "@/components/simple-rich-text";

/**
 * The clinic message: simple rich text's paragraphs, bold, italics and links,
 * plus bulleted and numbered lists in rich text content's list style. Links
 * take the field's `text-link` colour, as in FAQ answers. The wrapper's grid
 * gap spaces paragraphs and lists.
 */
const clinicMessageComponents: PortableTextComponents = {
  ...simpleRichTextComponents,
  list: {
    bullet: ({ children }) => (
      <ul className="list-outside list-disc space-y-2 pl-6">{children}</ul>
    ),
    number: ({ children }) => (
      <ol className="list-outside list-decimal space-y-2 pl-6">{children}</ol>
    ),
  },
  marks: {
    ...simpleRichTextComponents?.marks,
    customLink: createCustomLinkMarkRenderer(
      "font-medium text-link underline decoration-link/40 underline-offset-4 hover:decoration-link",
    ),
  },
};

export type ClinicNote = {
  /** The clinic's name; in Presentation it carries stega. */
  name: string;
  message?: PortableTextProps["value"] | null;
  /** Who signs the note, from Clinic settings; the standard signature when empty. */
  signature?: string | null;
};

function ClinicMessage({ message }: { message: ClinicNote["message"] }) {
  const blocks = Array.isArray(message) ? message : [];
  return blocks.length ? (
    <PortableText components={clinicMessageComponents} value={blocks} />
  ) : null;
}

/**
 * Setebaid's note to the families of one clinic, inside the hero of the
 * clinic's own page: a quiet card under the headline. Setebaid is the one
 * speaking, so the card is signed by Setebaid, in the handwritten note style
 * the hero already uses. The hero's status line names the clinic above it.
 */
export function ClinicHeroNote({ name, message, signature }: ClinicNote) {
  if (!Array.isArray(message) || !message.length) return null;
  return (
    <aside
      aria-label={`A note for families from ${stegaClean(name)}`}
      // On phones the card sits closer to the text under it, so the
      // page's first button stays near the first screen.
      className="card-quiet -mb-4 max-w-[44ch] rounded-2xl border border-border p-5 sm:p-6 md:mb-0 lg:p-7"
    >
      <div className="grid gap-3 text-body">
        <ClinicMessage message={message} />
      </div>
      <p className="mt-3 -rotate-1 text-note-sm text-link sm:mt-4">
        {stegaClean(signature)?.trim() ? signature : DEFAULT_CLINIC_MESSAGE_SIGNATURE}
      </p>
    </aside>
  );
}

/**
 * The fallback for a general page that does not open with the hero: a band
 * with the clinic's name and message, clear of the site header.
 */
export function ClinicWelcome({ name, message }: ClinicNote) {
  return (
    // In Presentation the name carries stega; the label gets the plain name.
    <section
      aria-label={`A note for families from ${stegaClean(name)}`}
      className="field-sand pt-[calc(var(--header-height)+var(--header-gap)+2.5rem)] pb-10 md:pb-14"
      data-header-overlay="light"
    >
      <div className="container-content">
        <div className="mx-auto max-w-[70ch]">
          <p className="text-eyebrow">From your care team at</p>
          <h2 className="text-headline mt-2 text-balance">{name}</h2>
          <div className="text-lead mt-4 grid gap-4 text-ink-soft">
            <ClinicMessage message={message} />
          </div>
        </div>
      </div>
    </section>
  );
}

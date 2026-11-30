import { PortableText, type PortableTextComponents, type PortableTextProps } from "@portabletext/react";
import { stegaClean } from "next-sanity";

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

/**
 * The top of a clinic's own page: the clinic's name and its message for the
 * families it gives labels to. The catch-all clinic page follows it.
 */
export function ClinicWelcome({
  name,
  message,
}: {
  name: string;
  message?: PortableTextProps["value"] | null;
}) {
  const blocks = Array.isArray(message) ? message : [];
  return (
    // In Presentation the name carries stega; the label gets the plain name.
    <section aria-label={`A message from ${stegaClean(name)}`} className="field-sand py-10 md:py-14">
      <div className="container-content">
        <div className="mx-auto max-w-[70ch]">
          <p className="text-eyebrow">From your care team at</p>
          <h2 className="text-headline mt-2 text-balance">{name}</h2>
          {blocks.length ? (
            <div className="text-lead mt-4 grid gap-4 text-ink-soft">
              <PortableText components={clinicMessageComponents} value={blocks} />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

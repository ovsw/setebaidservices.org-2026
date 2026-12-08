import { stegaClean } from "next-sanity";
import { Button } from "@/components/ui/button";

/**
 * A newsletter issue's PDF, ready to link: the file's address, its label, and
 * in Presentation the click-to-edit target for the issue's "PDF version" field.
 */
export type NewsletterPdf = { dataSanity?: string; href: string; label: string };

/**
 * The link to a newsletter's PDF on Sanity's file CDN, or undefined when the
 * issue has none. It opens the file itself in a new tab: a forced download
 * (`?dl=`) saved it silently, so a click looked like it did nothing.
 */
export function newsletterPdfLink(
  pdf: { url: string | null } | null | undefined,
  dataSanity?: string,
): NewsletterPdf | undefined {
  const href = stegaClean(pdf?.url)?.trim();
  if (!href) return undefined;
  return { dataSanity, href, label: "Download the PDF" };
}

export function NewsletterPdfButton({
  onDark = false,
  pdf,
  variant = "primary",
}: {
  onDark?: boolean;
  pdf: NewsletterPdf;
  variant?: "primary" | "outline";
}) {
  return (
    <Button asChild lift={false} onDark={onDark} variant={variant}>
      <a
        data-sanity={pdf.dataSanity}
        href={pdf.href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {pdf.label}
      </a>
    </Button>
  );
}

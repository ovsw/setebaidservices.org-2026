import { Button } from "@/components/ui/button";

/** A newsletter issue's PDF, ready to link: the download address and its label. */
export type NewsletterPdf = { href: string; label: string };

/**
 * The download link for a newsletter's PDF, or undefined when the issue has
 * none. Sanity's `dl` parameter makes the file CDN send it as an attachment
 * under its original name; a `download` attribute would not work across
 * origins.
 */
export function newsletterPdfLink(
  pdf: { url: string | null; originalFilename: string | null } | null | undefined,
): NewsletterPdf | undefined {
  if (!pdf?.url) return undefined;
  const url = new URL(pdf.url);
  url.searchParams.set("dl", pdf.originalFilename?.trim() || "newsletter.pdf");
  return { href: url.toString(), label: "Download the PDF" };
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
      <a href={pdf.href}>{pdf.label}</a>
    </Button>
  );
}

import type { ValidationContext } from "sanity";

import { clinicCodeError, clinicPath } from "../../../shared/clinics.ts";
import { ROOT_SLUG_FILTER } from "../../../shared/root-slug-filter.ts";

type SlugValue = { current?: string };

type CodeOwners = {
  clinic?: string | null;
  page?: string | null;
  redirect?: string | null;
};

/**
 * Why another document stops this clinic from owning /go/<code> and the
 * Source <code>, or undefined. A redirect or a page at the same address would
 * answer before the clinic, and a QR redirect with the same Source would mix
 * its visits with the clinic's on the dashboard.
 */
export function clinicCodeOwnerError(code: string, owners: CodeOwners) {
  if (owners.clinic) return `Another clinic already uses ${code}: ${owners.clinic}`;
  if (owners.page) return `${clinicPath(code)} is already a page on the Website: ${owners.page}`;
  if (owners.redirect) {
    return `A redirect already uses ${clinicPath(code)} or the source name ${code}: ${owners.redirect}`;
  }
  return undefined;
}

export async function validateClinicCode(
  value: SlugValue | undefined,
  context: ValidationContext,
) {
  const code = value?.current;
  if (!code) return true;
  const formatError = clinicCodeError(code);
  if (formatError) return formatError;

  const documentId = context.document?._id;
  if (!documentId) return true;
  const publishedId = documentId.replace(/^drafts\./, "").replace(/^versions\.[^.]+\./, "");
  const client = context
    .getClient({ apiVersion: "2026-03-23" })
    .withConfig({ perspective: "raw" });
  const owners = await client.fetch<CodeOwners>(
    `{
      "clinic": *[
        _type == "clinic" && !sanity::versionOf($publishedId) && code.current == $code
      ][0]{"v": coalesce(name, _id)}.v,
      "page": *[_type == "page" && ${ROOT_SLUG_FILTER}][0]{"v": coalesce(title, _id)}.v,
      "redirect": *[
        _type == "redirect" && (source.current == $path || utmSource == $code)
      ][0].source.current
    }`,
    { code, path: clinicPath(code), publishedId, slug: clinicPath(code).slice(1) },
  );

  return clinicCodeOwnerError(code, owners) ?? true;
}

import { groq } from "next-sanity";
import { PUBLIC_VISIBILITY_FILTER } from "../../../shared/public-visibility";
import { ROOT_SLUG_FILTER } from "../../../shared/root-slug-filter";
import { metaQuery } from "./shared/meta";
import { pageSharingPhotoQuery } from "./shared/sharing-photo";
import { pageBuilderQuery } from "./page-builder";

/** One newsletter issue, shaped like a page plus its date and PDF. */
export const NEWSLETTER_QUERY = groq`
  *[_type == "newsletter" && ${ROOT_SLUG_FILTER}][0]{
    _id,
    _type,
    title,
    description,
    issueDate,
    "slug": slug.current,
    hidden,
    "pdf": pdf.asset->{url, originalFilename},
    ${pageBuilderQuery},
    ${metaQuery},
    ${pageSharingPhotoQuery},
  }
`;

export const NEWSLETTERS_SLUGS_QUERY = groq`*[_type == "newsletter" && defined(slug) && ${PUBLIC_VISIBILITY_FILTER}]{slug}`;

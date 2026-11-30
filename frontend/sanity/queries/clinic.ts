import { groq } from "next-sanity";
import { ROOT_SLUG_FILTER } from "../../../shared/root-slug-filter";

/**
 * What answers a /go/ address, in one request: a published page with that
 * slug, else the published clinic whose code is the address's last part.
 */
export const GO_ADDRESS_QUERY = groq`{
  "page": count(*[_type == "page" && ${ROOT_SLUG_FILTER}]) > 0,
  "clinic": *[_type == "clinic" && code.current == $code][0]{
    "hasOwnPage": hasOwnPage == true
  }
}`;

/** A clinic with its own page: its name and message, shown on that page. */
export const CLINIC_PAGE_QUERY = groq`
  *[_type == "clinic" && code.current == $code && hasOwnPage == true][0]{
    name,
    message
  }
`;

export const CLINIC_PAGE_CODES_QUERY = groq`
  *[_type == "clinic" && hasOwnPage == true && defined(code.current)]{
    "code": code.current
  }
`;

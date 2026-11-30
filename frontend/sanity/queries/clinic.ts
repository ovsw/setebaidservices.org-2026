import { groq } from "next-sanity";
import { ROOT_SLUG_FILTER } from "../../../shared/root-slug-filter";
import { simpleRichTextQuery } from "./shared/simple-rich-text";

/**
 * The slug of the general page for clinics, from Clinic settings. Null when
 * the settings or the page are missing; the Website then uses /go/doctor
 * (shared/clinic-settings.ts).
 */
const CLINIC_GENERAL_PAGE_SLUG = groq`*[_id == "clinicSettings"][0].generalPage->slug.current`;

/**
 * What answers a /go/ address, in one request: a published page with that
 * slug, else the published clinic whose code is the address's last part, and
 * the general page that a clinic without its own page sends families to.
 */
export const GO_ADDRESS_QUERY = groq`{
  "page": count(*[_type == "page" && ${ROOT_SLUG_FILTER}]) > 0,
  "clinic": *[_type == "clinic" && code.current == $code][0]{
    "hasOwnPage": hasOwnPage == true
  },
  "generalPageSlug": ${CLINIC_GENERAL_PAGE_SLUG}
}`;

/**
 * A clinic with its own page: its name and message, shown on that page, and
 * the general page for clinics, whose content the page shows under them.
 * The message is rich text; its links resolve like every other inline link,
 * so a link to a Hidden page has no address.
 */
export const CLINIC_PAGE_QUERY = groq`{
  "clinic": *[_type == "clinic" && code.current == $code && hasOwnPage == true][0]{
    name,
    "message": message[]{
      ${simpleRichTextQuery}
    }
  },
  "generalPageSlug": ${CLINIC_GENERAL_PAGE_SLUG},
  "messageSignature": *[_id == "clinicSettings"][0].messageSignature
}`;

export const CLINIC_PAGE_CODES_QUERY = groq`
  *[_type == "clinic" && hasOwnPage == true && defined(code.current)]{
    "code": code.current
  }
`;

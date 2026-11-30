import { defineQuery } from "next-sanity";

/**
 * The message for families who scanned a clinic's label. A clinic is an
 * active, published QR redirect with a clinic name; its Source is its code.
 */
export const CLINIC_MESSAGE_QUERY = defineQuery(/* groq */ `
  *[
    _type == "redirect" &&
    !(_id in path("drafts.**")) &&
    status == "active" &&
    utmSource == $source &&
    defined(clinic.name) &&
    defined(clinic.message)
  ][0]{
    "name": clinic.name,
    "message": clinic.message
  }
`);

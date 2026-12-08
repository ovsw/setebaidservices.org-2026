import { defineQuery } from "next-sanity";

/**
 * What the team dashboard needs to give each Source its campaign: the
 * published QR and email redirects with a source name, and the published
 * clinics' codes (every clinic shares one campaign, shared/clinics.ts).
 */
export const DASHBOARD_CAMPAIGNS_QUERY = defineQuery(/* groq */ `{
  "redirects": *[
    _type == "redirect" &&
    !(_id in path("drafts.**")) &&
    defined(utmSource) &&
    defined(utmCampaign)
  ]{ utmSource, utmCampaign },
  "clinicCodes": *[
    _type == "clinic" &&
    !(_id in path("drafts.**")) &&
    defined(code.current)
  ].code.current
}`);

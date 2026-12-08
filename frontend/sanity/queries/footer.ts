import { defineQuery } from "next-sanity";
import { imageQuery } from "./shared/image";
import { internalReferenceHref } from "./shared/internal-href";
import { simpleRichTextQuery } from "./shared/simple-rich-text";

const destinationProjection = `{
  openInNewTab,
  "href": select(
    kind == "internal" => ${internalReferenceHref},
    kind == "external" => external
  )
}`;

const linkProjection = `{
  _key,
  label,
  destination${destinationProjection}
}`;

export const FOOTER_QUERY = defineQuery(`
  *[_type == "footer" && _id == "footer"][0]{
    _id,
    heading,
    accent,
    actions[]${linkProjection},
    logos[]{
      _key,
      _type,
      alt,
      imageUrl,
      image{
        ${imageQuery}
      },
      destination${destinationProjection}
    },
    contactLinks[]{
      _key,
      icon,
      label,
      destination${destinationProjection}
    },
    columns[]{
      _key,
      heading,
      links[]${linkProjection}
    },
    "legalLinks": coalesce(legalLinks, compliance.legalLinks)[]${linkProjection},
    "copyrightStartYear": coalesce(copyrightStartYear, compliance.copyrightStartYear),
    "copyrightOwner": coalesce(copyrightOwner, compliance.copyrightOwner),
    charityStatement,
    charityNotice[]{
      ${simpleRichTextQuery}
    },
    "officeHours": *[_type == "settings" && _id == "settings"][0].officeHours{
      weekly[]{ days, opens, closes },
      closedDays[]{ from, to, reason }
    }
  }
`);

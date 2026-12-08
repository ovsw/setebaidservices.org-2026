import Image from "next/image";
import { Fragment } from "react";
import {
  PortableText,
  stegaClean,
  type PortableTextComponents,
} from "next-sanity";
import { createCustomLinkMarkRenderer } from "@/components/portable-text/custom-link-mark";
import { simpleRichTextComponents } from "@/components/simple-rich-text";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { officeHoursSummary, type OfficeHours } from "@/lib/office-hours";
import { siteName } from "@/lib/site-name";
import { FooterLink } from "./footer-link";
import { FooterMarkLogos } from "./footer-mark-logos";
import { FooterIcon, socialIconFor } from "./icons";
import { OfficeOpenSign } from "./office-open-sign";
import type {
  FooterColumnModel,
  FooterLinkModel,
  FooterModel,
} from "./model";

const contactIcons = { email: Mail, phone: Phone, pin: MapPin } as const;

const charityComponents: PortableTextComponents = {
  ...simpleRichTextComponents,
  marks: {
    ...simpleRichTextComponents?.marks,
    customLink: createCustomLinkMarkRenderer(
      "underline decoration-current/40 underline-offset-2 transition-colors duration-200 hover:text-campfire-amber",
    ),
  },
};

function LinkList({ links }: { links: FooterLinkModel[] }) {
  return (
    <ul className="flex flex-col items-start gap-[13px]">
      {links.map((link) => {
        const socialIcon = socialIconFor(link.href);

        return (
          <li key={link.key}>
            <FooterLink link={link} dataSanity={undefined}>
              <span className="flex items-center gap-2.5 text-[14.5px] text-birch-bark/75 transition-colors duration-200 hover:text-campfire-amber">
                {socialIcon ? (
                  <FooterIcon className="size-4 shrink-0" name={socialIcon} />
                ) : null}
                {link.label}
              </span>
            </FooterLink>
          </li>
        );
      })}
    </ul>
  );
}

/** The office hours row: the live open sign (browser only), then the hours. */
function OfficeHoursRow({ hours }: { hours: OfficeHours }) {
  return (
    <li className="contents">
      <Clock
        aria-hidden="true"
        className="mt-px size-4 text-birch-bark/55"
        strokeWidth={1.8}
      />
      <div className="font-mono text-sm leading-6 tracking-[0.02em] text-birch-bark/75">
        <span className="sr-only">Office hours: </span>
        <OfficeOpenSign hours={hours} />
        <span className="block">{`${officeHoursSummary(hours)} Eastern time`}</span>
      </div>
    </li>
  );
}

function FooterColumn({ column }: { column: FooterColumnModel }) {
  const headingId = `footer-column-${column.key}`;
  return (
    <section aria-labelledby={headingId}>
      <h2
        className="mb-[19px] font-display text-[15px] font-bold tracking-[0.02em] text-birch-bark"
        id={headingId}
      >
        {column.heading}
      </h2>
      <LinkList links={column.links} />
    </section>
  );
}

function FooterAction({
  link,
  primary,
}: {
  link: FooterLinkModel;
  primary: boolean;
}) {
  return (
    <FooterLink link={link}>
      <span
        className={
          primary
            ? "inline-flex items-center rounded-pill bg-campfire-amber px-[30px] py-4 font-bold text-pine-night transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-campfire-amber-deep motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            : "inline-flex items-center rounded-pill border-[1.5px] border-birch-bark/50 px-[30px] py-[15.5px] font-semibold text-birch-bark transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-birch-bark/90 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        }
      >
        {link.label}
      </span>
    </FooterLink>
  );
}

export function SiteFooter({
  dataAttribute,
  model,
}: {
  dataAttribute?: (path: string) => string | undefined;
  model: FooterModel;
}) {
  // The first logo is the site lockup beside the contact block; the rest are
  // affiliation and historic marks, uploaded as one-colour cream artwork so
  // they read on the dark footer without a light box behind them. Live seals
  // keep the colours their service draws.
  const { siteLogo, markLogos, officeHours } = model;
  // The hours row follows the first phone row, or ends the list without one.
  const phoneRow = model.contactLinks.findIndex(({ icon }) => icon === "phone");

  return (
    <footer
      className="relative z-[1] -mt-(--section-overlap) rounded-t-section bg-pine-night px-content-x pb-8 pt-16 text-birch-bark/75 phone:pb-10 phone:pt-[100px]"
      data-footer-state="ready"
    >
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-wrap items-end justify-between gap-[34px] pb-[70px]">
          <div>
            <h2
              className="text-headline font-display text-birch-bark"
              id="site-footer-heading"
            >
              <span data-sanity={dataAttribute?.("heading")}>{model.heading}</span>
              <br />
              <span
                className="heading-emphasis text-highlight"
                data-sanity={dataAttribute?.("accent")}
              >
                {model.accent}
              </span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3.5">
            {model.actions.map((action, index) => (
              <FooterAction
                key={action.key}
                link={action}
                primary={index === model.actions.length - 1}
              />
            ))}
          </div>
        </div>

        {/* Below 1280px the contact block takes its own row. The four link
            columns stay together until they pair up below tablet width. */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-11 border-y border-birch-bark/15 py-[60px] tablet:grid-cols-4 min-[1280px]:grid-cols-[1.5fr_repeat(4,1fr)] min-[1280px]:gap-12">
          <section
            aria-label={`${siteName} contact information`}
            className="col-span-full min-[1280px]:col-span-1"
          >
            <div className="mb-[26px] flex items-center">
              <FooterLink link={siteLogo.link}>
                <span className="flex h-[72px] items-center justify-center">
                  <Image
                    alt={siteLogo.alt}
                    className="max-h-[72px] w-auto max-w-[220px] object-contain"
                    data-sanity={dataAttribute?.(
                      `logos[_key==\"${siteLogo.key}\"].image`,
                    )}
                    height={siteLogo.image.height}
                    sizes="220px"
                    src={siteLogo.image.src}
                    width={siteLogo.image.width}
                  />
                </span>
              </FooterLink>
            </div>
            <ul className="grid grid-cols-[20px_1fr] items-start gap-x-3.5 gap-y-3">
              {model.contactLinks.map(({ icon, link }, index) => {
                const ContactIcon = contactIcons[icon];
                return (
                <Fragment key={link.key}>
                <li className="contents">
                  <ContactIcon
                    aria-hidden="true"
                    className="mt-px size-4 text-birch-bark/55"
                    strokeWidth={1.8}
                  />
                  <FooterLink link={link}>
                    <span className="whitespace-pre-line font-mono text-sm leading-6 tracking-[0.02em] text-birch-bark/75 transition-colors duration-200 hover:text-campfire-amber">
                      <span className="sr-only">
                        {icon === "pin"
                          ? "Address: "
                          : icon === "phone"
                            ? "Phone: "
                            : "Email: "}
                      </span>
                      {link.label}
                    </span>
                  </FooterLink>
                </li>
                {index === phoneRow && officeHours ? (
                  <OfficeHoursRow hours={officeHours} />
                ) : null}
                </Fragment>
                );
              })}
              {officeHours && phoneRow === -1 ? (
                <OfficeHoursRow hours={officeHours} />
              ) : null}
            </ul>
          </section>

          {model.columns.map((column) => (
            <FooterColumn column={column} key={column.key} />
          ))}
        </div>

        {markLogos.length ? (
          <FooterMarkLogos
            dataSanity={dataAttribute?.("logos")}
            items={markLogos.map((logo) => ({
              key: logo.key,
              dataSanity: dataAttribute?.(`logos[_key==\"${logo.key}\"]`),
              node: (
                <FooterLink link={logo.link}>
                  <span className="flex h-14 items-center opacity-80 transition-opacity duration-200 hover:opacity-100 tablet:h-[72px]">
                    {/* An encoded alt gives the image its own overlay on top
                        of the item's, which blocks dragging the item. */}
                    {logo.kind === "seal" ? (
                      // The seal's service redraws it when the rating
                      // changes, so it loads from its own URL every visit;
                      // next/image would cache a copy.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt={stegaClean(logo.alt)}
                        className="h-full w-auto max-w-[140px] object-contain"
                        decoding="async"
                        loading="lazy"
                        src={logo.src}
                      />
                    ) : (
                      <Image
                        alt={stegaClean(logo.alt)}
                        className="h-full w-auto max-w-[140px] object-contain"
                        height={logo.image.height}
                        sizes="140px"
                        src={logo.image.src}
                        width={logo.image.width}
                      />
                    )}
                  </span>
                </FooterLink>
              ),
            }))}
          />
        ) : null}

        <div className="flex flex-wrap items-center gap-x-[26px] gap-y-3 pt-7 text-[14px] text-birch-bark/75">
          <p className="desktop:mr-auto">
            ©
            <span data-sanity={dataAttribute?.("copyrightStartYear")}>
              {model.copyrightYears}
            </span>{" "}
            <span data-sanity={dataAttribute?.("copyrightOwner")}>
              {model.copyrightOwner}
            </span>
          </p>
          {model.legalLinks.map((link) => (
            <FooterLink key={link.key} link={link}>
              <span className="transition-colors duration-200 hover:text-campfire-amber">
                {link.label}
              </span>
            </FooterLink>
          ))}
        </div>
        {Array.isArray(model.charityStatement) ? (
          <div
            className="mt-6 grid max-w-[80ch] gap-2 text-[13px] leading-relaxed text-birch-bark/75"
            data-sanity={dataAttribute?.("charityNotice")}
          >
            <PortableText
              components={charityComponents}
              value={model.charityStatement}
            />
          </div>
        ) : model.charityStatement ? (
          <p
            className="mt-6 max-w-[80ch] text-[13px] leading-relaxed text-birch-bark/75"
            data-sanity={dataAttribute?.("charityStatement")}
          >
            {model.charityStatement}
          </p>
        ) : null}
      </div>
    </footer>
  );
}

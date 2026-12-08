import { render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteFooter } from "./site-footer";
import type { OfficeHours } from "@/lib/office-hours";
import type { FooterModel } from "./model";

const link = (
  key: string,
  label: string,
  href: string,
  openInNewTab = false,
) => ({ key, label, href, openInNewTab });

const model: FooterModel = {
  heading: "Until next summer,",
  accent: "see you on the island",
  actions: [link("enroll", "Enroll", "https://example.com", true)],
  siteLogo: {
    kind: "image",
    key: "site",
    alt: "Setebaid Services logo",
    image: {
      src: "https://cdn.sanity.io/images/test-project/test/logo.png",
      width: 200,
      height: 100,
    },
    link: link("site", "Setebaid Services logo", "/"),
  },
  markLogos: [],
  contactLinks: [
    {
      icon: "pin",
      link: link(
        "address",
        "10 Main Street\nExample City",
        "https://maps.example.com",
        true,
      ),
    },
    {
      icon: "email",
      link: link("email", "hello@example.com", "mailto:hello@example.com"),
    },
  ],
  columns: [
    {
      key: "company",
      heading: "Company",
      links: [
        link("about", "About", "/about"),
        link("instagram", "Instagram", "https://www.instagram.com/camp"),
        link("youtube", "YouTube", "https://youtube.com/@camp"),
        link("facebook", "Facebook", "https://m.facebook.com/camp"),
      ],
    },
  ],
  legalLinks: [link("privacy", "Privacy", "/privacy")],
  copyrightYears: "2024-2026",
  copyrightOwner: "Northline Studio",
  charityStatement: "Registration does not imply endorsement.",
  officeHours: null,
};

describe("SiteFooter", () => {
  it("renders sign-off, logos, navigation, and linked contact rows", () => {
    render(<SiteFooter model={model} />);
    const footer = screen.getByRole("contentinfo");

    expect(
      within(footer).getByRole("heading", { name: /Until next summer/ }),
    ).toHaveAttribute("id", "site-footer-heading");
    expect(
      within(footer).getByRole("img", {
        name: "Setebaid Services logo",
      }),
    ).toBeInTheDocument();
    expect(
      within(footer).getByRole("heading", { name: "Company" }),
    ).toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "About" })).toHaveAttribute(
      "href",
      "/about",
    );
    expect(
      within(footer)
        .getByRole("link", { name: "Instagram" })
        .querySelector('[data-footer-icon="instagram"]'),
    ).toBeInTheDocument();
    expect(
      within(footer)
        .getByRole("link", { name: "YouTube" })
        .querySelector('[data-footer-icon="youtube"]'),
    ).toBeInTheDocument();
    expect(
      within(footer)
        .getByRole("link", { name: "Facebook" })
        .querySelector('[data-footer-icon="facebook"]'),
    ).toBeInTheDocument();
    expect(
      within(footer).getByRole("link", { name: "About" }).querySelector("svg"),
    ).not.toBeInTheDocument();
    expect(
      within(footer).getByRole("link", { name: /10 Main Street/ }),
    ).toHaveAttribute("href", "https://maps.example.com");
    expect(document.querySelector('a[href="#"]')).not.toBeInTheDocument();
  });

  describe("office hours", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    const hours: OfficeHours = {
      weekly: [
        { days: ["mon", "tue", "wed", "thu", "fri"], opens: "10:00", closes: "15:00" },
      ],
      closedDays: [],
    };
    const withPhone: FooterModel = {
      ...model,
      officeHours: hours,
      contactLinks: [
        model.contactLinks[0]!,
        {
          icon: "phone",
          link: link("phone", "(555) 010-0100", "tel:+15550100100"),
        },
        model.contactLinks[1]!,
      ],
    };

    it("shows no sign or hours row without office hours", () => {
      render(<SiteFooter model={model} />);
      expect(screen.queryByText(/Eastern time/)).not.toBeInTheDocument();
      expect(document.querySelector("[data-office-open]")).toBeNull();
    });

    it("renders the hours but no open/closed claim on the server", () => {
      const html = renderToString(<SiteFooter model={withPhone} />);
      expect(html).toContain("Monday to Friday, 10 a.m. to 3 p.m. Eastern time");
      expect(html).not.toContain("data-office-open");
    });

    it("adds the hours after the phone row and the sign in the browser", () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      // A Tuesday, 11:30 a.m. Eastern.
      vi.setSystemTime(new Date("2026-12-08T16:30:00Z"));
      render(<SiteFooter model={withPhone} />);

      const hoursLine = screen.getByText(
        "Monday to Friday, 10 a.m. to 3 p.m. Eastern time",
      );
      const row = hoursLine.parentElement!;
      expect(row).toHaveTextContent(/^Office hours: /);
      expect(row.closest("li")?.previousElementSibling).toHaveTextContent(
        "(555) 010-0100",
      );
      expect(document.querySelector('[data-office-open="true"]')).toHaveTextContent(
        "Open now · until 3 p.m.",
      );
    });
  });

  it("maps editable footer copy to its Sanity paths", () => {
    const dataAttribute = (path: string) => `field:${path}`;
    render(<SiteFooter dataAttribute={dataAttribute} model={model} />);

    expect(
      document.querySelector('[data-sanity="field:copyrightStartYear"]'),
    ).toHaveTextContent("2024-2026");
    expect(
      document.querySelector('[data-sanity="field:copyrightOwner"]'),
    ).toHaveTextContent("Northline Studio");
  });
});

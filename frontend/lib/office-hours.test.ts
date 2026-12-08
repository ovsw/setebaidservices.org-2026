import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  normalizeOfficeHours,
  officeHoursSummary,
  officeStatus,
  type OfficeClosure,
  type OfficeHours,
  type OfficePeriod,
} from "@/lib/office-hours";

const weekdays = (closedDays: OfficeClosure[] = []): OfficeHours => ({
  weekly: [{ days: ["mon", "tue", "wed", "thu", "fri"], opens: "10:00", closes: "15:00" }],
  closedDays,
});

const everyDay: OfficeHours = {
  weekly: [{ days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], opens: "10:00", closes: "15:00" }],
  closedDays: [],
};

/** Every `now` is an explicit UTC instant, so no answer depends on the machine's time zone. */
const at = (iso: string) => new Date(iso);
const label = (hours: OfficeHours, iso: string) => officeStatus(hours, at(iso)).label;

describe("officeStatus", () => {
  // Tuesday 8 December 2026: Eastern Standard Time, UTC-5.
  it("opens at 10:00 and closes at 15:00 Eastern, in winter", () => {
    expect(officeStatus(weekdays(), at("2026-12-08T14:59:00Z"))).toEqual({
      open: false,
      label: "Closed now · opens today at 10 a.m.",
    });
    expect(officeStatus(weekdays(), at("2026-12-08T15:00:00Z"))).toEqual({
      open: true,
      label: "Open now · until 3 p.m.",
    });
    expect(officeStatus(weekdays(), at("2026-12-08T19:59:00Z")).open).toBe(true);
    expect(officeStatus(weekdays(), at("2026-12-08T20:00:00Z"))).toEqual({
      open: false,
      label: "Closed now · opens tomorrow at 10 a.m.",
    });
  });

  // Tuesday 14 July 2026: Eastern Daylight Time, UTC-4.
  it("opens at 10:00 and closes at 15:00 Eastern, in summer", () => {
    expect(officeStatus(weekdays(), at("2026-07-14T13:59:00Z")).open).toBe(false);
    expect(officeStatus(weekdays(), at("2026-07-14T14:00:00Z")).open).toBe(true);
    expect(officeStatus(weekdays(), at("2026-07-14T18:59:00Z")).open).toBe(true);
    expect(officeStatus(weekdays(), at("2026-07-14T19:00:00Z")).open).toBe(false);
  });

  it("answers in Eastern time for a visitor whose own day is already tomorrow", () => {
    // Wednesday 00:30 in Tokyo is Tuesday 10:30 in Pennsylvania.
    expect(label(weekdays(), "2026-12-08T15:30:00Z")).toBe("Open now · until 3 p.m.");
    // Wednesday 01:00 UTC is still Tuesday evening in Pennsylvania.
    expect(label(weekdays(), "2026-12-09T01:00:00Z")).toBe("Closed now · opens tomorrow at 10 a.m.");
  });

  it("says when it opens later the same morning", () => {
    expect(label(weekdays(), "2026-12-08T11:00:00Z")).toBe("Closed now · opens today at 10 a.m.");
  });

  it("says Monday on a Friday evening", () => {
    expect(label(weekdays(), "2026-12-11T22:00:00Z")).toBe("Closed now · opens Monday at 10 a.m.");
  });

  it("says tomorrow on a Sunday", () => {
    expect(label(weekdays(), "2026-12-13T17:00:00Z")).toBe("Closed now · opens tomorrow at 10 a.m.");
  });

  describe("on the 2027 daylight-saving change days", () => {
    it("starts summer time on 14 March without shifting the day", () => {
      // 01:30 EST, before the clocks go forward.
      expect(label(everyDay, "2027-03-14T06:30:00Z")).toBe("Closed now · opens today at 10 a.m.");
      // 09:59 and 10:00 EDT.
      expect(officeStatus(everyDay, at("2027-03-14T13:59:00Z")).open).toBe(false);
      expect(officeStatus(everyDay, at("2027-03-14T14:00:00Z")).open).toBe(true);
      // 23:30 EDT on the Sunday: Monday is tomorrow.
      expect(label(weekdays(), "2027-03-15T03:30:00Z")).toBe("Closed now · opens tomorrow at 10 a.m.");
    });

    it("ends summer time on 7 November without shifting the day", () => {
      // 23:30 EDT on Saturday 6 November.
      expect(label(everyDay, "2027-11-07T03:30:00Z")).toBe("Closed now · opens tomorrow at 10 a.m.");
      // 01:30 EST, after the clocks go back.
      expect(label(everyDay, "2027-11-07T06:30:00Z")).toBe("Closed now · opens today at 10 a.m.");
      // 09:59 and 10:00 EST.
      expect(officeStatus(everyDay, at("2027-11-07T14:59:00Z")).open).toBe(false);
      expect(officeStatus(everyDay, at("2027-11-07T15:00:00Z")).open).toBe(true);
      // Friday 5 November, evening EDT.
      expect(label(weekdays(), "2027-11-05T22:00:00Z")).toBe("Closed now · opens Monday at 10 a.m.");
    });
  });

  describe("on a machine in another time zone", () => {
    const original = process.env.TZ;
    beforeAll(() => {
      process.env.TZ = "Asia/Tokyo";
    });
    afterAll(() => {
      process.env.TZ = original;
    });

    it("gives the same answers", () => {
      expect(label(weekdays(), "2026-12-08T14:59:00Z")).toBe("Closed now · opens today at 10 a.m.");
      expect(label(weekdays(), "2026-12-08T15:00:00Z")).toBe("Open now · until 3 p.m.");
      expect(label(weekdays(), "2026-12-11T22:00:00Z")).toBe("Closed now · opens Monday at 10 a.m.");
    });
  });

  it("runs on to the end of a period that starts when the current one ends", () => {
    const split: OfficeHours = {
      weekly: [
        { days: ["tue"], opens: "12:00", closes: "15:30" },
        { days: ["tue"], opens: "09:00", closes: "12:00" },
      ],
      closedDays: [],
    };
    expect(label(split, "2026-12-08T15:00:00Z")).toBe("Open now · until 3:30 p.m.");
  });

  it("finds the next period later the same day after a lunch break", () => {
    const lunch: OfficeHours = {
      weekly: [
        { days: ["tue"], opens: "09:00", closes: "12:00" },
        { days: ["tue"], opens: "13:00", closes: "17:00" },
      ],
      closedDays: [],
    };
    expect(label(lunch, "2026-12-08T16:00:00Z")).toBe("Open now · until 12 p.m.");
    expect(label(lunch, "2026-12-08T17:30:00Z")).toBe("Closed now · opens today at 1 p.m.");
  });

  it("names a one-day closure with its reason", () => {
    const hours = weekdays([{ from: "2026-11-26", reason: "Thanksgiving" }]);
    // Thursday 26 November 2026, 10:00 EST.
    expect(officeStatus(hours, at("2026-11-26T15:00:00Z"))).toEqual({
      open: false,
      label: "Closed today for Thanksgiving · opens tomorrow at 10 a.m.",
    });
    // Before opening time the reason shows too.
    expect(label(hours, "2026-11-26T12:00:00Z")).toBe("Closed today for Thanksgiving · opens tomorrow at 10 a.m.");
    expect(label(hours, "2026-11-27T15:00:00Z")).toBe("Open now · until 3 p.m.");
  });

  it("skips a closure that runs across a weekend and the year end", () => {
    const hours = weekdays([{ from: "2026-12-24", to: "2027-01-01", reason: "the holidays" }]);
    // Wednesday 23 December, after closing: the next opening is Monday 4 January.
    expect(label(hours, "2026-12-23T21:00:00Z")).toBe("Closed now · opens Monday, January 4 at 10 a.m.");
    // Monday 28 December, inside the closure.
    expect(label(hours, "2026-12-28T15:00:00Z")).toBe(
      "Closed today for the holidays · opens Monday, January 4 at 10 a.m.",
    );
    // Friday 1 January 2027, the last day.
    expect(label(hours, "2027-01-01T15:00:00Z")).toBe("Closed today for the holidays · opens Monday at 10 a.m.");
    // Saturday 26 December has no hours anyway, and still names the closure.
    expect(label(hours, "2026-12-26T15:00:00Z")).toBe(
      "Closed today for the holidays · opens Monday, January 4 at 10 a.m.",
    );
    expect(label(hours, "2027-01-04T15:00:00Z")).toBe("Open now · until 3 p.m.");
  });

  it("names a closure on a day without hours", () => {
    const hours = weekdays([{ from: "2026-12-12", reason: "Staff retreat" }]);
    expect(label(hours, "2026-12-12T15:00:00Z")).toBe("Closed today for Staff retreat · opens Monday at 10 a.m.");
  });

  it("looks 14 days ahead and no further", () => {
    // Monday 4 January 2027 at noon; the office reopens Monday 18 January, 14 days on.
    const twoWeeks = weekdays([{ from: "2027-01-04", to: "2027-01-15" }]);
    expect(label(twoWeeks, "2027-01-04T17:00:00Z")).toBe("Closed now · opens Monday, January 18 at 10 a.m.");
    // Closed through the 18th: the next opening is 15 days on.
    const longer = weekdays([{ from: "2027-01-04", to: "2027-01-18" }]);
    expect(officeStatus(longer, at("2027-01-04T17:00:00Z"))).toEqual({ open: false, label: "Closed now" });
    const withReason = weekdays([{ from: "2027-01-04", to: "2027-02-01", reason: "winter break" }]);
    expect(label(withReason, "2027-01-13T17:00:00Z")).toBe("Closed today for winter break");
  });

  it("writes times in the site's style", () => {
    const odd = (opens: string, closes: string): OfficeHours => ({
      weekly: [{ days: ["tue"], opens, closes }],
      closedDays: [],
    });
    expect(label(odd("10:30", "12:00"), "2026-12-08T14:00:00Z")).toBe("Closed now · opens today at 10:30 a.m.");
    expect(label(odd("10:30", "12:00"), "2026-12-08T16:00:00Z")).toBe("Open now · until 12 p.m.");
    // Monday evening: Tuesday's 00:00 opening is tomorrow at 12 a.m.
    expect(label(odd("00:00", "08:05"), "2026-12-08T03:00:00Z")).toBe("Closed now · opens tomorrow at 12 a.m.");
    expect(label(odd("00:00", "08:05"), "2026-12-08T06:00:00Z")).toBe("Open now · until 8:05 a.m.");
  });
});

describe("normalizeOfficeHours", () => {
  it("keeps valid rows and drops malformed ones", () => {
    expect(
      normalizeOfficeHours({
        weekly: [
          { days: ["fri", "mon", "mon", "funday", null], opens: "10:00", closes: "15:00" },
          { days: [], opens: "10:00", closes: "15:00" },
          { days: ["funday"], opens: "10:00", closes: "15:00" },
          { days: "mon", opens: "10:00", closes: "15:00" },
          { days: ["sat"], opens: "9:00", closes: "12:00" },
          { days: ["sat"], opens: "24:00", closes: "25:00" },
          { days: ["sat"], opens: "10:00", closes: "10:00" },
          { days: ["sat"], opens: "22:00", closes: "02:00" },
          { days: ["sat"], opens: 900, closes: "12:00" },
          { days: ["sat"] },
          null,
          "mon 10-3",
        ],
        closedDays: [
          { from: "2026-11-26", reason: "  Thanksgiving  " },
          { from: "2026-12-24", to: "2027-01-01", reason: "   " },
          { from: "2026-12-31", to: "2026-12-30" },
          { from: "2026-12-31", to: "2026-02-30" },
          { from: "2027-02-29" },
          { from: "2026-13-01" },
          { from: "26-12-01" },
          { to: "2026-12-01" },
          { from: 20261201 },
          null,
        ],
      }),
    ).toEqual({
      weekly: [{ days: ["mon", "fri"], opens: "10:00", closes: "15:00" }],
      closedDays: [
        { from: "2026-11-26", reason: "Thanksgiving" },
        { from: "2026-12-24", to: "2027-01-01" },
        { from: "2026-12-31" },
        { from: "2026-12-31" },
      ],
    });
  });

  it("returns empty closed days when they are missing", () => {
    expect(
      normalizeOfficeHours({ weekly: [{ days: ["mon"], opens: "10:00", closes: "15:00" }], closedDays: null }),
    ).toEqual({ weekly: [{ days: ["mon"], opens: "10:00", closes: "15:00" }], closedDays: [] });
  });

  it("returns null when no valid weekly period is left", () => {
    expect(normalizeOfficeHours(null)).toBeNull();
    expect(normalizeOfficeHours(undefined)).toBeNull();
    expect(normalizeOfficeHours("hours")).toBeNull();
    expect(normalizeOfficeHours([])).toBeNull();
    expect(normalizeOfficeHours({})).toBeNull();
    expect(normalizeOfficeHours({ weekly: null, closedDays: [{ from: "2026-11-26" }] })).toBeNull();
    expect(normalizeOfficeHours({ weekly: [{ days: ["mon"], opens: "15:00", closes: "10:00" }] })).toBeNull();
  });
});

describe("officeHoursSummary", () => {
  const summary = (...weekly: OfficePeriod[]) => officeHoursSummary({ weekly, closedDays: [] });

  it("reads a run of three or more days as a range", () => {
    expect(summary({ days: ["mon", "tue", "wed", "thu", "fri"], opens: "10:00", closes: "15:00" })).toBe(
      "Monday to Friday, 10 a.m. to 3 p.m.",
    );
  });

  it("reads two days in a row, one day, and days apart", () => {
    expect(summary({ days: ["sun", "sat"], opens: "10:00", closes: "12:00" })).toBe(
      "Saturday and Sunday, 10 a.m. to 12 p.m.",
    );
    expect(summary({ days: ["sat"], opens: "09:30", closes: "12:00" })).toBe("Saturday, 9:30 a.m. to 12 p.m.");
    expect(summary({ days: ["fri", "mon", "wed"], opens: "10:00", closes: "15:00" })).toBe(
      "Monday, Wednesday and Friday, 10 a.m. to 3 p.m.",
    );
    expect(summary({ days: ["mon", "tue", "wed", "fri"], opens: "10:00", closes: "15:00" })).toBe(
      "Monday to Wednesday and Friday, 10 a.m. to 3 p.m.",
    );
  });

  it("joins two periods of a day and separates groups", () => {
    expect(
      summary(
        { days: ["mon", "tue", "wed", "thu", "fri"], opens: "09:00", closes: "12:00" },
        { days: ["mon", "tue", "wed", "thu", "fri"], opens: "13:00", closes: "17:00" },
        { days: ["sat"], opens: "10:00", closes: "12:00" },
      ),
    ).toBe("Monday to Friday, 9 a.m. to 12 p.m. and 1 p.m. to 5 p.m.; Saturday, 10 a.m. to 12 p.m.");
    expect(
      summary(
        { days: ["mon", "tue", "wed", "thu"], opens: "10:00", closes: "15:00" },
        { days: ["fri"], opens: "10:00", closes: "13:00" },
      ),
    ).toBe("Monday to Thursday, 10 a.m. to 3 p.m.; Friday, 10 a.m. to 1 p.m.");
  });
});

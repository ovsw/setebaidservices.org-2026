/** Setebaid is in Pennsylvania. */
export const OFFICE_TIME_ZONE = "America/New_York";

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
/** `opens`/`closes` are 24-hour "HH:MM" Eastern wall-clock times. */
export type OfficePeriod = { days: Weekday[]; opens: string; closes: string };
/** `from`/`to` are "YYYY-MM-DD" Eastern days, both included; no `to` means one day. */
export type OfficeClosure = { from: string; to?: string; reason?: string };
export type OfficeHours = { weekly: OfficePeriod[]; closedDays: OfficeClosure[] };
export type OfficeStatus = { open: boolean; label: string };

/** Monday first, the order the summary reads days in. */
const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const WEEKDAY_NAMES: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};
/** `Date.getUTCDay()` order: Sunday is 0. */
const BY_UTC_DAY: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** How far ahead the sign looks for the next opening. */
const SEARCH_DAYS = 14;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

function isCalendarDay(value: unknown): value is string {
  if (typeof value !== "string" || !DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readPeriod(raw: unknown): OfficePeriod | null {
  if (!isRecord(raw)) return null;
  const { days, opens, closes } = raw;
  if (!Array.isArray(days)) return null;
  const known = WEEKDAYS.filter((day) => days.includes(day));
  if (known.length === 0) return null;
  if (typeof opens !== "string" || typeof closes !== "string") return null;
  if (!CLOCK.test(opens) || !CLOCK.test(closes)) return null;
  if (minutes(closes) <= minutes(opens)) return null;
  return { days: known, opens, closes };
}

function readClosure(raw: unknown): OfficeClosure | null {
  if (!isRecord(raw) || !isCalendarDay(raw.from)) return null;
  const closure: OfficeClosure = { from: raw.from };
  if (isCalendarDay(raw.to) && raw.to >= raw.from) closure.to = raw.to;
  const reason = typeof raw.reason === "string" ? raw.reason.trim() : "";
  if (reason) closure.reason = reason;
  return closure;
}

/** Reads untrusted data (the GROQ result). Drops rows that are malformed; returns null when no valid weekly period is left. */
export function normalizeOfficeHours(raw: unknown): OfficeHours | null {
  if (!isRecord(raw)) return null;
  const weekly = (Array.isArray(raw.weekly) ? raw.weekly : [])
    .map(readPeriod)
    .filter((period): period is OfficePeriod => period !== null);
  if (weekly.length === 0) return null;
  const closedDays = (Array.isArray(raw.closedDays) ? raw.closedDays : [])
    .map(readClosure)
    .filter((closure): closure is OfficeClosure => closure !== null);
  return { weekly, closedDays };
}

type Run = { opens: number; closes: number };

/** The opening times of one weekday, sorted, with touching or overlapping periods joined. */
function runsOn(hours: OfficeHours, weekday: Weekday): Run[] {
  const periods = hours.weekly
    .filter((period) => period.days.includes(weekday))
    .map((period) => ({ opens: minutes(period.opens), closes: minutes(period.closes) }))
    .sort((a, b) => a.opens - b.opens || a.closes - b.closes);
  const runs: Run[] = [];
  for (const period of periods) {
    const last = runs.at(-1);
    if (last && period.opens <= last.closes) last.closes = Math.max(last.closes, period.closes);
    else runs.push({ ...period });
  }
  return runs;
}

/** A time in the site's style: "10 a.m.", "10:30 a.m.", "12 p.m.". */
function clockLabel(total: number) {
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  const suffix = hour < 12 ? "a.m." : "p.m.";
  const shown = hour % 12 || 12;
  return minute === 0 ? `${shown} ${suffix}` : `${shown}:${String(minute).padStart(2, "0")} ${suffix}`;
}

const easternClock = new Intl.DateTimeFormat("en-US", {
  timeZone: OFFICE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The Eastern day ("YYYY-MM-DD") and minutes after midnight of a moment. */
function easternNow(now: Date) {
  const parts: Record<string, string> = {};
  for (const part of easternClock.formatToParts(now)) parts[part.type] = part.value;
  // Some engines write midnight as hour 24 even in the h23 cycle.
  const hour = Number(parts.hour) % 24;
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: hour * 60 + Number(parts.minute) };
}

/** Calendar arithmetic on the day string, so daylight saving cannot shift a day. */
function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const weekdayOf = (day: string) => BY_UTC_DAY[new Date(`${day}T00:00:00Z`).getUTCDay()];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "January 4" for "2027-01-04". */
const dateLabel = (day: string) => `${MONTH_NAMES[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;

const closuresOn = (hours: OfficeHours, day: string) =>
  hours.closedDays.filter((closure) => closure.from <= day && day <= (closure.to ?? closure.from));

/** Whether the office is open at `now`, with the sign's words. */
export function officeStatus(hours: OfficeHours, now: Date): OfficeStatus {
  const { day: today, time } = easternNow(now);
  const todaysClosures = closuresOn(hours, today);
  const todaysRuns = runsOn(hours, weekdayOf(today));

  if (todaysClosures.length === 0) {
    const current = todaysRuns.find((run) => run.opens <= time && time < run.closes);
    if (current) return { open: true, label: `Open now · until ${clockLabel(current.closes)}` };
  }

  const reason = todaysClosures.find((closure) => closure.reason)?.reason;
  const closed = reason ? `Closed today for ${reason}` : "Closed now";

  for (let offset = 0; offset <= SEARCH_DAYS; offset++) {
    const day = addDays(today, offset);
    if (closuresOn(hours, day).length > 0) continue;
    const weekday = weekdayOf(day);
    const next = runsOn(hours, weekday).find((run) => offset > 0 || run.opens > time);
    if (!next) continue;
    // A week or more ahead, the weekday alone would read as the coming one.
    const when =
      offset === 0
        ? "today"
        : offset === 1
          ? "tomorrow"
          : offset < 7
            ? WEEKDAY_NAMES[weekday]
            : `${WEEKDAY_NAMES[weekday]}, ${dateLabel(day)}`;
    return { open: false, label: `${closed} · opens ${when} at ${clockLabel(next.opens)}` };
  }
  return { open: false, label: closed };
}

/** "Monday, Wednesday and Friday" */
function listWords(words: string[]) {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** Weekday indexes (Monday 0) as words: three or more in a row read "Monday to Friday". */
function daysLabel(indexes: number[]) {
  const runs: number[][] = [];
  for (const index of indexes) {
    const run = runs.at(-1);
    if (run && run.at(-1) === index - 1) run.push(index);
    else runs.push([index]);
  }
  const words = runs.flatMap((run) => {
    const names = run.map((index) => WEEKDAY_NAMES[WEEKDAYS[index]]);
    return run.length >= 3 ? [`${names[0]} to ${names.at(-1)}`] : names;
  });
  return listWords(words);
}

/** The weekly hours as a sentence fragment, e.g. "Monday to Friday, 10 a.m. to 3 p.m." */
export function officeHoursSummary(hours: OfficeHours): string {
  const groups = new Map<string, number[]>();
  WEEKDAYS.forEach((weekday, index) => {
    const runs = runsOn(hours, weekday);
    if (runs.length === 0) return;
    const times = runs.map((run) => `${clockLabel(run.opens)} to ${clockLabel(run.closes)}`).join(" and ");
    groups.set(times, [...(groups.get(times) ?? []), index]);
  });
  return [...groups].map(([times, indexes]) => `${daysLabel(indexes)}, ${times}`).join("; ");
}

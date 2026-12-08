import { neon } from "@neondatabase/serverless";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ANALYTICS_TIME_ZONE, nextScheduledCopy } from "@/lib/analytics-copy";
import {
  type DashboardCounts,
  type DashboardNumbers as Numbers,
  type DashboardPageCounts,
  type DashboardPreset,
  type DashboardRow,
  type DashboardRange,
  type SourceCampaigns,
  campaignChoices,
  dashboardCampaign,
  dashboardRange,
  readDashboardNumbers,
  sourceCampaigns,
} from "@/lib/team-dashboard-numbers";
import { TEAM_DASHBOARD_PATH } from "@/lib/team-dashboard-session";
import { fetchDashboardCampaigns } from "@/sanity/lib/fetch";
import { UpdateNowButton } from "./update-now-button";

const PRESETS: { preset: Exclude<DashboardPreset, "custom">; label: string }[] = [
  { preset: "season", label: "This season" },
  { preset: "7d", label: "Last 7 days" },
  { preset: "30d", label: "Last 30 days" },
];

const PAGE_COLUMNS: { key: keyof DashboardPageCounts; label: string }[] = [
  { key: "visits", label: "Visits" },
  { key: "scans", label: "QR scans" },
  { key: "callTaps", label: "Call taps" },
  { key: "emailTaps", label: "Email taps" },
  { key: "formRequests", label: "Form requests" },
];

const COLUMNS: { key: keyof DashboardCounts; label: string }[] = [
  ...PAGE_COLUMNS,
  { key: "giveClicks", label: "Give clicks" },
];

/** The dashboard's address for a period and a campaign. */
function dashboardHref(
  { preset, range }: { preset: DashboardPreset; range: DashboardRange },
  campaign: string | undefined,
) {
  const params = new URLSearchParams();
  if (preset === "custom") {
    params.set("from", range.from);
    params.set("to", range.to);
  } else if (preset !== "season") {
    params.set("range", preset);
  }
  if (campaign) params.set("campaign", campaign);
  const query = params.toString();
  return `${TEAM_DASHBOARD_PATH}${query ? `?${query}` : ""}`;
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: ANALYTICS_TIME_ZONE,
  timeZoneName: "short",
});

function sourceLabel(row: DashboardRow) {
  if (row.card) return row.source;
  if (row.source === "direct") return "Direct (website, search, links)";
  return `${row.source} (no card)`;
}

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: SearchParams[string]) => (Array.isArray(value) ? value[0] : value);

/** Each Source's campaign from the Studio; none when Sanity cannot be read. */
async function loadCampaigns(): Promise<SourceCampaigns | undefined> {
  try {
    return sourceCampaigns(await fetchDashboardCampaigns());
  } catch (error) {
    console.error("Team dashboard campaigns failed to load.", error);
    return undefined;
  }
}

async function loadNumbers(
  range: DashboardRange,
  options: { campaigns?: SourceCampaigns; campaign?: string },
): Promise<Numbers | string> {
  const url = process.env.DATABASE_URL;
  if (!url) return "The numbers are not connected yet: DATABASE_URL is missing.";
  try {
    return await readDashboardNumbers(neon(url, { fullResults: true }), range, options);
  } catch (error) {
    console.error("Team dashboard numbers failed to load.", error);
    return "The numbers could not be loaded. Try again in a minute.";
  }
}

/** Counts per Source for a chosen period. Never shows entry details. */
export async function DashboardNumbers({ searchParams }: { searchParams: SearchParams }) {
  const period = dashboardRange({
    range: first(searchParams.range),
    from: first(searchParams.from),
    to: first(searchParams.to),
  });
  const { preset, range } = period;
  const campaigns = await loadCampaigns();
  const campaign = campaigns && dashboardCampaign(first(searchParams.campaign), campaigns);
  const choices = campaigns ? campaignChoices(campaigns) : [];
  const numbers = await loadNumbers(range, { campaigns, campaign });

  return (
    <div className="mt-8 space-y-8">
      <nav aria-label="Period" className="flex flex-wrap items-end gap-3">
        {PRESETS.map((item) => (
          <Button
            key={item.preset}
            asChild
            size="compact"
            variant={item.preset === preset ? "primary" : "outline"}
          >
            <Link
              href={dashboardHref({ preset: item.preset, range }, campaign)}
              aria-current={item.preset === preset ? "page" : undefined}
            >
              {item.label}
            </Link>
          </Button>
        ))}
        <form method="get" action={TEAM_DASHBOARD_PATH} className="flex flex-wrap items-end gap-3">
          {campaign && <input type="hidden" name="campaign" value={campaign} />}
          <div className="grid gap-1">
            <Label htmlFor="dashboard-from">From</Label>
            <Input id="dashboard-from" type="date" name="from" defaultValue={range.from} required />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="dashboard-to">To</Label>
            <Input id="dashboard-to" type="date" name="to" defaultValue={range.to} required />
          </div>
          <Button type="submit" size="compact" variant={preset === "custom" ? "primary" : "outline"}>
            Show
          </Button>
        </form>
      </nav>

      {choices.length > 0 && (
        <nav aria-label="Campaign" className="flex flex-wrap items-end gap-3">
          {[undefined, ...choices].map((item) => (
            <Button
              key={item ?? ""}
              asChild
              size="compact"
              variant={item === campaign ? "primary" : "outline"}
            >
              <Link
                href={dashboardHref(period, item)}
                aria-current={item === campaign ? "page" : undefined}
              >
                {item ?? "All campaigns"}
              </Link>
            </Button>
          ))}
        </nav>
      )}
      {!campaigns && (
        <p>
          The campaigns could not be loaded from the Studio. The numbers below are for all
          campaigns; no campaign filter is applied.
        </p>
      )}

      {typeof numbers === "string" ? (
        <p role="alert">{numbers}</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left tabular-nums">
              <thead>
                <tr className="border-b">
                  <th scope="col" className="py-2 pr-4">Source</th>
                  <th scope="col" className="py-2 pr-4">Campaign</th>
                  {COLUMNS.map((column) => (
                    <th key={column.key} scope="col" className="py-2 pr-4 text-right">
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {numbers.rows.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNS.length + 2} className="py-4">
                      No visits or requests in this period.
                    </td>
                  </tr>
                ) : (
                  numbers.rows.map((row) => (
                    <tr key={row.source} className="border-b">
                      <th scope="row" className="py-2 pr-4 font-normal">{sourceLabel(row)}</th>
                      <td className="py-2 pr-4">{row.campaign}</td>
                      {COLUMNS.map((column) => (
                        <td key={column.key} className="py-2 pr-4 text-right">
                          {column.key === "scans" && !row.card ? (
                            <span aria-label="Not possible without a card">—</span>
                          ) : (
                            row[column.key]
                          )}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <th scope="row" className="py-2 pr-4">Total</th>
                  <td className="py-2 pr-4" />
                  {COLUMNS.map((column) => (
                    <td key={column.key} className="py-2 pr-4 text-right">
                      {numbers.totals[column.key]}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>

          <section aria-labelledby="dashboard-pages" className="space-y-2">
            <h2 id="dashboard-pages" className="text-2xl font-semibold">By page</h2>
            <p>
              Where visitors from a card, a clinic label, an email link or a /go address landed,
              and what they did there. Ordinary website visits are not included.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left tabular-nums">
                <thead>
                  <tr className="border-b">
                    <th scope="col" className="py-2 pr-4">Page</th>
                    {PAGE_COLUMNS.map((column) => (
                      <th key={column.key} scope="col" className="py-2 pr-4 text-right">
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {numbers.pages.length === 0 ? (
                    <tr>
                      <td colSpan={PAGE_COLUMNS.length + 1} className="py-4">
                        No visits from cards, labels, email links or /go addresses in this period.
                      </td>
                    </tr>
                  ) : (
                    numbers.pages.map((row) => (
                      <tr key={row.page} className="border-b">
                        <th scope="row" className="py-2 pr-4 font-normal">{row.page}</th>
                        {PAGE_COLUMNS.map((column) => (
                          <td key={column.key} className="py-2 pr-4 text-right">
                            {row[column.key]}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <dl className="grid gap-2">
            <div>
              <dt className="inline font-semibold">Missing entries: </dt>
              <dd className="inline">
                {numbers.missingEntries}
                {numbers.missingEntries > 0 &&
                  " — requests that reached only one of Formspark and the database."}
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold">Last updated: </dt>
              <dd className="inline">
                {numbers.lastUpdated ? timeFormat.format(numbers.lastUpdated) : "Not yet"}
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold">Next automatic update: </dt>
              <dd className="inline">{timeFormat.format(nextScheduledCopy())}</dd>
            </div>
          </dl>

          <UpdateNowButton />
        </>
      )}
    </div>
  );
}

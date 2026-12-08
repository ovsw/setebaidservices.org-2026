import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  readTeamDashboardSession,
  TEAM_DASHBOARD_COOKIE,
} from "@/lib/team-dashboard-session";
import { Button } from "@/components/ui/button";
import { DashboardNumbers } from "./dashboard-numbers";
import { DashboardRequests } from "./dashboard-requests";

// Private team page: never indexed, not in the sitemap, no analytics.
export const metadata: Metadata = {
  title: "Team dashboard",
  robots: { index: false, follow: false },
};

// The Studio tool that signs a person in to this page (studio/tools/team-dashboard.tsx).
// Without the Studio's address the page still says what to do, without a link.
const STUDIO_DASHBOARD_URL = process.env.NEXT_PUBLIC_STUDIO_URL
  ? new URL("/team-dashboard", process.env.NEXT_PUBLIC_STUDIO_URL).toString()
  : undefined;

// The session is read before anything renders, so the page has no prerendered
// shell. Without a shell, every response is built for one person and sent as
// `private, no-store`; with one, Vercel marks the shell publicly cacheable.
export const instant = false;

export default async function TeamDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = readTeamDashboardSession(
    (await cookies()).get(TEAM_DASHBOARD_COOKIE)?.value,
  );
  const params = await searchParams;

  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      {session ? (
        <>
          <h1 className="text-3xl font-semibold">Team dashboard</h1>
          <DashboardNumbers searchParams={params} />
          <DashboardRequests searchParams={params} />
        </>
      ) : (
        <div className="space-y-4">
          <h1 className="text-3xl font-semibold">Team dashboard</h1>
          <p className="text-lg">
            This page opens from the Studio, so that only the Setebaid team can see it. Sign in
            to the Studio, then press &ldquo;Open team dashboard&rdquo; there. You stay signed
            in here for one day.
          </p>
          {STUDIO_DASHBOARD_URL && (
            <Button asChild variant="primary">
              <a href={STUDIO_DASHBOARD_URL}>Go to the Studio</a>
            </Button>
          )}
        </div>
      )}
    </main>
  );
}

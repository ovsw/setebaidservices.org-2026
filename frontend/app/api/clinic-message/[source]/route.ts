import { isRouteSlug } from "@/lib/routes";
import { sanityFetch } from "@/sanity/lib/live";
import { CLINIC_MESSAGE_QUERY } from "@/sanity/queries/clinic";
import type { CLINIC_MESSAGE_QUERY_RESULT } from "@/sanity.types";

async function fetchClinicMessage(source: string) {
  "use cache";
  const { data } = await sanityFetch({
    query: CLINIC_MESSAGE_QUERY,
    params: { source },
    perspective: "published",
    stega: false,
  });
  return data as CLINIC_MESSAGE_QUERY_RESULT;
}

/**
 * The clinic message for a Source, for the visitor who just scanned that
 * clinic's label (components/clinic-message.tsx). 404 when the Source is not
 * a clinic with a message. Clinic entries are public content.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/clinic-message/[source]">,
) {
  const { source } = await ctx.params;
  const clinic = isRouteSlug(source) ? await fetchClinicMessage(source) : null;
  if (!clinic?.name || !clinic.message) {
    return Response.json(null, { status: 404 });
  }
  return Response.json({ name: clinic.name, message: clinic.message });
}

import { getPublishedId, type DocumentStore } from "sanity";
import {
  defineLocations,
  defineDocuments,
} from "sanity/presentation";
import type {
  DocumentLocationResolver,
  DocumentLocationResolverObject,
  DocumentLocationsState,
  PresentationPluginOptions,
} from "sanity/presentation";
import { CLINIC_SETTINGS_ID } from "../../shared/clinic-settings.ts";
import { ROOT_SLUG_FILTER } from "../../shared/root-slug-filter.ts";
import {
  clinicPresentationLocations,
  getPresentationPath,
  resolveCategoryPath,
  resolveContentPath,
  type ClinicLocationInput,
} from "./routes.ts";

export { resolveContentPath } from "./routes.ts";

type ListenQueryResult = ReturnType<DocumentStore["listenQuery"]>;
type Observer<T> = {
  next: (value: T) => void;
  error: (error: unknown) => void;
  complete: () => void;
};

/**
 * `source` with each value passed through `project`. The Studio has no direct
 * rxjs dependency, so the result is built with the source's own Observable
 * class, the one Presentation checks for.
 */
function mapListenQuery<T, R>(
  source: ListenQueryResult,
  project: (value: T) => R,
): ListenQueryResult {
  const ObservableClass = source.constructor as new (
    subscribe: (subscriber: Observer<R>) => () => void,
  ) => ListenQueryResult;
  return new ObservableClass((subscriber) => {
    const subscription = source.subscribe({
      next: (value: T) => subscriber.next(project(value)),
      error: (error: unknown) => subscriber.error(error),
      complete: () => subscriber.complete(),
    });
    return () => subscription.unsubscribe();
  });
}

/** The clinic, and the general page for clinics from Clinic settings. */
export const CLINIC_LOCATION_QUERY = `{
  "clinic": *[_id == $id][0]{name, "code": code.current, hasOwnPage},
  "generalPageSlug": *[_id == $settingsId][0].generalPage->slug.current
}`;

/** Any change to a clinic, Clinic settings or a page can move a clinic's location. */
export const CLINIC_LOCATION_LISTEN_QUERY = `*[_type in ["clinic", "clinicSettings", "page"]]`;

/**
 * A clinic's location depends on another document, Clinic settings, which a
 * `select` cannot reach, so this resolver queries both in the editor's
 * perspective and follows their changes. Presentation (sanity 6.16) calls a
 * function found under a type's key with the document store, as it does a
 * top-level locations function; the type definitions only list objects.
 */
export const clinicLocations: DocumentLocationResolver = (
  { id, perspectiveStack, variant },
  { documentStore },
) =>
  mapListenQuery(
    documentStore.listenQuery(
      { fetch: CLINIC_LOCATION_QUERY, listen: CLINIC_LOCATION_LISTEN_QUERY },
      { id: getPublishedId(id), settingsId: CLINIC_SETTINGS_ID },
      { perspective: perspectiveStack, variant },
    ),
    (
      result: { clinic?: ClinicLocationInput; generalPageSlug?: string | null } | null,
    ): DocumentLocationsState =>
      clinicPresentationLocations(result?.clinic, result?.generalPageSlug),
  );

export const resolve: PresentationPluginOptions["resolve"] = {
  locations: {
    page: defineLocations({
      select: {
        title: "title",
        slug: "slug.current",
      },
      resolve: (doc) => {
        const href = resolveContentPath(doc?.slug);
        return {
          locations: href
            ? [{ title: doc?.title || "Untitled", href }]
            : [],
        };
      },
    }),
    post: defineLocations({
      select: {
        title: "title",
        slug: "slug.current",
      },
      resolve: (doc) => ({
        locations: [
          {
            title: doc?.title || "Untitled",
            href: getPresentationPath("post", doc?.slug) ?? "/stories",
          },
          { title: "Stories", href: "/stories" },
        ],
      }),
    }),
    newsletter: defineLocations({
      select: {
        title: "title",
        slug: "slug.current",
      },
      resolve: (doc) => {
        const href = getPresentationPath("newsletter", doc?.slug);
        return {
          locations: href
            ? [{ title: doc?.title || "Untitled newsletter", href }]
            : [],
        };
      },
    }),
    category: defineLocations({
      select: {
        title: "title",
        slug: "slug.current",
      },
      resolve: (doc) => {
        const href = resolveCategoryPath(doc?.slug);
        return {
          locations: href
            ? [{ title: doc?.title || "Untitled Category", href }]
            : [],
        };
      },
    }),
    blogIndex: defineLocations({
      select: { title: "title" },
      resolve: (doc) => ({
        locations: [{ title: doc?.title || "Blog Index", href: "/stories" }],
      }),
    }),
    homePage: defineLocations({
      select: { title: "title" },
      resolve: (doc) => ({
        locations: [{ title: doc?.title || "Home Page", href: "/" }],
      }),
    }),
    clinic: clinicLocations as unknown as DocumentLocationResolverObject,
  },
  mainDocuments: defineDocuments([
    {
      route: "/stories",
      filter: `_id == "blogIndex"`,
    },
    {
      route: "/",
      filter: `_id == 'homePage' && _type == 'homePage'`,
    },
    {
      route: "/stories/category/:slug",
      filter: `_type == 'category' && slug.current in [$slug, "/" + $slug]`,
    },
    {
      route: "/stories/:slug",
      filter: `_type == 'post' && ${ROOT_SLUG_FILTER}`,
    },
    {
      route: "/newsletter/:slug",
      filter: `_type == 'newsletter' && ${ROOT_SLUG_FILTER}`,
    },
    {
      // A /go/ address is a page when one has that slug, as on the Website
      // (proxy.ts); only otherwise is it the clinic with that code.
      route: "/go/:code",
      filter: `(_type == 'page' && ${ROOT_SLUG_FILTER}) || (_type == 'clinic' && code.current == $code && count(*[_type == 'page' && ${ROOT_SLUG_FILTER}]) == 0)`,
      params: ({ params }) => ({ slug: `go/${params.code}`, code: params.code }),
    },
    {
      route: "/:slug(.+)",
      filter: `_type == 'page' && ${ROOT_SLUG_FILTER}`,
    },
  ]),
};

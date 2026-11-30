import assert from "node:assert/strict";
import test from "node:test";
import {
  CLINIC_GENERAL_PAGE_LOCATION_TITLE,
  clinicPresentationLocations,
  getDocumentPresentationPath,
  getDocumentSlug,
  getPresentationPath,
  isPresentationDocumentType,
  resolveCategoryPath,
  resolveContentPath,
} from "./routes.ts";
import {
  CLINIC_LOCATION_LISTEN_QUERY,
  CLINIC_LOCATION_QUERY,
  clinicLocations,
  resolve,
} from "./resolve.ts";

test("does not treat an ordinary index slug as homepage identity", () => {
  assert.equal(resolveContentPath("index"), "/index");
});

test("normalizes leading and trailing slashes", () => {
  assert.equal(resolveContentPath("///method-process///"), "/method-process");
});

test("resolves a normal page slug to a canonical path", () => {
  assert.equal(getPresentationPath("page", "about"), "/about");
  assert.equal(
    getPresentationPath("page", "staff/available-positions"),
    "/staff/available-positions",
  );
});

test("resolves a normal post slug to a canonical path", () => {
  assert.equal(getPresentationPath("post", "first-post"), "/stories/first-post");
});

test("resolves a category slug under the blog category namespace", () => {
  assert.equal(
    getPresentationPath("category", "categories"),
    "/stories/category/categories",
  );
  assert.equal(resolveCategoryPath("/categories/"), "/stories/category/categories");
});

test("resolves the Blog Index singleton without an authored slug", () => {
  assert.equal(getPresentationPath("blogIndex"), "/stories");
});

test("missing and empty slugs disable Presentation navigation", () => {
  assert.equal(getPresentationPath("page", undefined), null);
  assert.equal(getPresentationPath("page", ""), null);
});

test("an existing draft is authoritative when resolving its slug", () => {
  assert.equal(
    getDocumentSlug({ slug: {} }, { slug: { current: "published-path" } }),
    undefined,
  );
  assert.equal(
    getDocumentSlug(undefined, { slug: { current: "published-path" } }),
    "published-path",
  );
});

test("unsupported document types do not expose the action", () => {
  assert.equal(isPresentationDocumentType("page"), true);
  assert.equal(isPresentationDocumentType("post"), true);
  assert.equal(isPresentationDocumentType("category"), true);
  assert.equal(isPresentationDocumentType("blogIndex"), true);
  assert.equal(isPresentationDocumentType("clinic"), true);
  assert.equal(isPresentationDocumentType("author"), false);
});

test("matches nested page paths when Presentation follows the preview", () => {
  assert.equal(resolve.mainDocuments.at(-1).route, "/:slug(.+)");
});

test("a clinic opens at its own address once it has a usable code", () => {
  assert.equal(getPresentationPath("clinic", "dr-smith-pediatrics"), "/go/dr-smith-pediatrics");
  assert.equal(
    getDocumentPresentationPath("clinic", undefined, { code: { current: "dr-smith" } }),
    "/go/dr-smith",
  );
  // The draft is authoritative, as for page slugs.
  assert.equal(
    getDocumentPresentationPath("clinic", { code: { current: "new-code" } }, { code: { current: "old-code" } }),
    "/go/new-code",
  );
  assert.equal(getDocumentPresentationPath("clinic", { name: "No code yet" }), null);
  assert.equal(getDocumentPresentationPath("clinic", { code: { current: "Bad Code" } }), null);
  assert.equal(getDocumentPresentationPath("page", { slug: { current: "about" } }), "/about");
});

test("a clinic with its own page is located at its address, titled with its name", () => {
  assert.deepEqual(
    clinicPresentationLocations({ name: "Test Clinic 1", code: "ctest-clinic-1", hasOwnPage: true }, "go/clinics"),
    { locations: [{ title: "Test Clinic 1", href: "/go/ctest-clinic-1" }] },
  );
});

test("a clinic without its own page is located at the general page", () => {
  assert.deepEqual(
    clinicPresentationLocations({ name: "Dr Smith", code: "dr-smith", hasOwnPage: false }, "/go/clinics/"),
    { locations: [{ title: CLINIC_GENERAL_PAGE_LOCATION_TITLE, href: "/go/clinics" }] },
  );
  assert.deepEqual(
    clinicPresentationLocations({ name: "Dr Smith", code: "dr-smith", hasOwnPage: false }, null),
    { locations: [{ title: CLINIC_GENERAL_PAGE_LOCATION_TITLE, href: "/go/doctor" }] },
  );
});

test("a clinic without a code yet has no location", () => {
  assert.deepEqual(clinicPresentationLocations({ name: "New", hasOwnPage: true }, null), {
    locations: [],
  });
  assert.deepEqual(clinicPresentationLocations(null, null), { locations: [] });
});

test("the clinic resolver queries the clinic and Clinic settings in the editor's perspective", () => {
  assert.equal(resolve.locations.clinic, clinicLocations);

  class FakeObservable {
    constructor(subscribe) {
      this._subscribe = subscribe;
    }
    subscribe(observer) {
      const teardown = this._subscribe(observer);
      return { unsubscribe: () => teardown?.() };
    }
  }
  const calls = [];
  const documentStore = {
    listenQuery: (query, params, options) => {
      calls.push({ query, params, options });
      return new FakeObservable((subscriber) => {
        subscriber.next({
          clinic: { name: "Test Clinic 1", code: "ctest-clinic-1", hasOwnPage: false },
          generalPageSlug: "go/clinics",
        });
        subscriber.complete();
      });
    },
  };

  const result = clinicLocations(
    { id: "drafts.clinic-1", type: "clinic", version: undefined, perspectiveStack: ["drafts"] },
    { documentStore },
  );
  assert.ok(result instanceof FakeObservable);
  const values = [];
  result.subscribe({ next: (value) => values.push(value), error: assert.fail, complete: () => {} });

  assert.deepEqual(calls, [
    {
      query: { fetch: CLINIC_LOCATION_QUERY, listen: CLINIC_LOCATION_LISTEN_QUERY },
      params: { id: "clinic-1", settingsId: "clinicSettings" },
      options: { perspective: ["drafts"], variant: undefined },
    },
  ]);
  assert.deepEqual(values, [
    { locations: [{ title: CLINIC_GENERAL_PAGE_LOCATION_TITLE, href: "/go/clinics" }] },
  ]);
});

test("/go/<code> selects a page with that slug before a clinic with that code", () => {
  const routes = resolve.mainDocuments.map(({ route }) => route);
  const goIndex = routes.indexOf("/go/:code");
  assert.ok(goIndex >= 0 && goIndex < routes.indexOf("/:slug(.+)"));

  const goResolver = resolve.mainDocuments[goIndex];
  assert.deepEqual(goResolver.params({ origin: "", path: "/go/doctor", params: { code: "doctor" } }), {
    slug: "go/doctor",
    code: "doctor",
  });
  // The clinic half only matches when no page has the address.
  assert.match(goResolver.filter, /^\(_type == 'page' && slug\.current in /);
  assert.match(goResolver.filter, /_type == 'clinic' && code\.current == \$code && count\(\*\[_type == 'page' && slug\.current in .*\]\) == 0\)$/);
});

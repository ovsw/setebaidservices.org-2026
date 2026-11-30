import assert from "node:assert/strict";
import test from "node:test";

import { getRedirectValidationIssues } from "./redirect-rules.ts";

function issues(current, redirects = [], liveRoutes = []) {
  return getRedirectValidationIssues({ current, redirects, liveRoutes });
}

test("allows many redirects to share a published destination", () => {
  assert.deepEqual(
    issues(
      { source: "/new-source", destination: "/target", status: "active" },
      [{ source: "/another", destination: "/target/", status: "active" }],
      [{ path: "/target", type: "page" }],
    ),
    { errors: {} },
  );
});

test("rejects duplicate active or inactive sources", () => {
  for (const status of ["active", "inactive"]) {
    assert.match(
      issues(
        { source: "/same/", destination: "/target", status: "active" },
        [{ source: "/same", destination: "/other", status }],
        [{ path: "/target", type: "page" }],
      ).errors.source,
      /already uses this source/,
    );
  }
});

test("rejects redirect chains in either direction", () => {
  assert.match(
    issues(
      { source: "/b", destination: "/c", status: "active" },
      [{ source: "/a", destination: "/b", status: "active" }],
      [{ path: "/c", type: "post" }],
    ).errors.source,
    /active redirect from \/a points here/,
  );
  assert.match(
    issues(
      { source: "/a", destination: "/b", status: "active" },
      [{ source: "/b", destination: "/c", status: "active" }],
    ).errors.destination,
    /create a chain/,
  );
});

test("rejects self redirects and sources that shadow published routes", () => {
  assert.match(
    issues({ source: "/same", destination: "/same/" }).errors.destination,
    /cannot be the same/,
  );
  assert.match(
    issues(
      { source: "/about", destination: "/target" },
      [],
      [{ path: "/about", type: "page" }],
    ).errors.source,
    /already used by a page/,
  );
});

test("reserves application routes but allows old post and category paths", () => {
  for (const source of [
    "/",
    "/stories",
    "/stories/2",
    "/stories/category",
    "/stories/category/news/2",
    "/api/draft-mode/enable",
    "/contact/thanks",
  ]) {
    assert.match(
      issues({ source, destination: "/target" }).errors.source,
      /reserved/,
      source,
    );
  }

  assert.equal(
    issues(
      { source: "/stories/old-post", destination: "/target" },
      [],
      [{ path: "/target", type: "page" }],
    ).errors.source,
    undefined,
  );
});

test("recognizes category routes as valid destinations", () => {
  assert.deepEqual(
    issues(
      {
        source: "/legacy-category",
        destination: "/stories/category/news",
        status: "active",
      },
      [],
      [{ path: "/stories/category/news", type: "category" }],
    ),
    { errors: {} },
  );
});

test("rejects missing destinations and unsafe paths", () => {
  assert.match(
    issues({ source: "/old", destination: "/missing" }).errors.destination,
    /non-existent or non-published/,
  );

  for (const source of ["old", "/bad\\source", "/old?preview=true"]) {
    assert.match(
      issues({ source, destination: "/target" }).errors.source,
      /internal path/,
    );
  }
  for (const destination of [
    "https://example.com",
    "/bad\\target",
    "/target#section",
  ]) {
    assert.match(
      issues({ source: "/source", destination }).errors.destination,
      /internal path/,
    );
  }
});

test("accepts a QR redirect with a source name and campaign tag", () => {
  assert.deepEqual(
    issues(
      {
        source: "/go/chop-nurses",
        destination: "/go/events",
        utmSource: "chop-nurses",
        utmCampaign: "fall-2026-events",
      },
      [{ source: "/go/t1d-summit", destination: "/go/events", utmSource: "t1d-summit" }],
      [{ path: "/go/events", type: "page" }],
    ),
    { errors: {} },
  );
});

test("rejects invalid or duplicate QR tags and QR sources outside /go/", () => {
  const routes = [{ path: "/target", type: "page" }];
  const qr = { destination: "/target", utmSource: "chop", utmCampaign: "fall" };

  for (const utmSource of ["Chop", "chop nurses", "chop_nurses", "-chop"]) {
    assert.match(
      issues({ ...qr, source: "/go/x", utmSource }, [], routes).errors.utmSource,
      /lowercase letters, digits and dashes/,
      utmSource,
    );
  }
  for (const utmSource of ["direct", "go-events"]) {
    assert.match(
      issues({ ...qr, source: "/go/x", utmSource }, [], routes).errors.utmSource,
      /visits without a card/,
      utmSource,
    );
  }
  assert.match(
    issues({ ...qr, source: "/go/x", utmCampaign: "Fall 2026" }, [], routes).errors
      .utmCampaign,
    /lowercase letters, digits and dashes/,
  );
  assert.match(
    issues(
      { ...qr, source: "/go/x" },
      [{ source: "/go/y", destination: "/target", status: "inactive", utmSource: "chop" }],
      routes,
    ).errors.utmSource,
    /already uses this source name/,
  );
  assert.match(
    issues({ ...qr, source: "/chop" }, [], routes).errors.source,
    /must start with \/go\//,
  );
  assert.match(
    issues({ ...qr, source: "/go/x", utmCampaign: undefined }, [], routes).errors
      .utmCampaign,
    /needs a campaign tag/,
  );
  assert.match(
    issues({ ...qr, source: "/go/x", utmSource: undefined }, [], routes).errors
      .utmCampaign,
    /Add a source name/,
  );
});

test("refuses a clinic's address and code for a redirect", () => {
  const routes = [{ path: "/target", type: "page" }];
  const clinicCodes = ["example-clinic"];
  const check = (current) =>
    getRedirectValidationIssues({ current, redirects: [], liveRoutes: routes, clinicCodes }).errors;

  assert.match(check({ source: "/go/example-clinic", destination: "/target" }).source, /A clinic already uses/);
  assert.match(
    check({ source: "/go/fair", destination: "/target", utmSource: "example-clinic", utmCampaign: "fall" })
      .utmSource,
    /A clinic already uses this source name/,
  );
  assert.deepEqual(check({ source: "/go/example-clinic/x", destination: "/target" }), {});
});

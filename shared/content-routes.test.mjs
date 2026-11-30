import assert from "node:assert/strict";
import test from "node:test";

import {
  categoryPath,
  isApplicationPath,
  isReservedPagePath,
  newsletterPath,
  normalizePublicPath,
  pagePath,
  postPath,
} from "./content-routes.ts";

test("resolves every routed document type without an ending slash", () => {
  assert.equal(pagePath("/about/"), "/about");
  assert.equal(
    pagePath("/staff/available-positions/"),
    "/staff/available-positions",
  );
  assert.equal(postPath("/first-post/"), "/stories/first-post");
  assert.equal(categoryPath("/news/"), "/stories/category/news");
  assert.equal(newsletterPath("/fall-2026/"), "/newsletter/fall-2026");
  assert.equal(newsletterPath("fall/2026"), null);
});

test("rejects missing and malformed routed slugs", () => {
  for (const slug of [undefined, "", "/", "Uppercase", "under_score", "two//segments", "two/Bad"]) {
    assert.equal(pagePath(slug), null, String(slug));
  }
  for (const slug of [undefined, "", "/", "two/segments", "Uppercase", "under_score"]) {
    assert.equal(postPath(slug), null, String(slug));
    assert.equal(categoryPath(slug), null, String(slug));
  }
});

test("normalizes safe internal paths and rejects unsafe values", () => {
  assert.equal(normalizePublicPath(" /old/path/ "), "/old/path");
  assert.equal(normalizePublicPath("https://example.com"), "");
  assert.equal(normalizePublicPath("/old?preview=true"), "");
  assert.equal(normalizePublicPath("/old#section"), "");
  assert.equal(normalizePublicPath("/bad\\path"), "");
});

test("recognizes application-owned routes", () => {
  for (const path of [
    "/",
    "/stories",
    "/stories/2",
    "/stories/category",
    "/stories/category/news/2",
    "/contact/thanks",
    "/api/draft-mode/enable",
    "/_next/static/file.js",
    "/robots.txt",
    "/sitemap.xml",
  ]) {
    assert.equal(isApplicationPath(path), true, path);
  }
  assert.equal(isApplicationPath("/about"), false);
  assert.equal(isApplicationPath("/stories/first-post"), false);
  assert.equal(isApplicationPath("/stories/category/news"), false);
});

test("reserves the blog namespace from editor-created pages", () => {
  assert.equal(isReservedPagePath("/stories/first-post"), true);
  assert.equal(isReservedPagePath("/staff/available-positions"), false);
});

test("reserves newsletter issues, not the newsletter landing page", () => {
  assert.equal(isReservedPagePath("/newsletter/fall-2026"), true);
  assert.equal(isReservedPagePath("/newsletter"), false);
  assert.equal(isReservedPagePath("/donate/newsletter"), false);
});

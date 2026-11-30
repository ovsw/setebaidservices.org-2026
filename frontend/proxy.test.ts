import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

import { config } from "@/proxy";
import { BLOG_CATEGORY_POST_COUNTS_QUERY } from "@/sanity/queries/blog-index";
import { publishedPostFilter } from "@/sanity/queries/blog-post-listing";
import { GO_ADDRESS_QUERY } from "@/sanity/queries/clinic";

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));

vi.mock("@/sanity/lib/client", () => ({
  client: { fetch: fetchMock },
}));

describe("blog post count cache", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.resetModules();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  test("does not query Sanity for the main blog route", async () => {
    const { proxy: freshProxy } = await import("@/proxy");

    const response = await freshProxy(
      new NextRequest("https://www.example.com/stories"),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("passes post routes through without treating their slug as pagination", async () => {
    const { proxy: freshProxy } = await import("@/proxy");

    const response = await freshProxy(
      new NextRequest("https://www.example.com/stories/first-post"),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(config.matcher).toEqual([
      "/((?!_next|api|.*\\..*).*)",
      "/go/:path*",
    ]);
  });

  test("does not query Sanity for validated draft-mode pagination", async () => {
    vi.stubEnv("__NEXT_PREVIEW_MODE_ID", "preview-id");
    const { proxy: freshProxy } = await import("@/proxy");

    const response = await freshProxy(
      new NextRequest("https://www.example.com/stories/2/", {
        headers: { cookie: "__prerender_bypass=preview-id" },
      }),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("returns 404 when a pagination route is out of range", async () => {
    fetchMock.mockResolvedValueOnce(1);
    const { proxy: freshProxy } = await import("@/proxy");

    const response = await freshProxy(
      new NextRequest("https://www.example.com/stories/2/"),
    );

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
  });

  test("shares one Sanity request across concurrent cache misses", async () => {
    let resolveFetch!: (value: number) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<number>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const { proxy: freshProxy } = await import("@/proxy");
    const requests = [1, 2, 3].map(() =>
      freshProxy(new NextRequest("https://www.example.com/stories/2/")),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveFetch(30);

    const responses = await Promise.all(requests);
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
  });

  test("fetches a fresh count after the cache expires", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    fetchMock.mockResolvedValueOnce(30).mockResolvedValueOnce(30);
    const { proxy: freshProxy } = await import("@/proxy");
    const request = () =>
      freshProxy(new NextRequest("https://www.example.com/stories/2/"));

    await request();
    vi.advanceTimersByTime(59_999);
    await request();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await request();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("fails open and clears a rejected post count refresh", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("Sanity unavailable"))
      .mockResolvedValueOnce(30);
    const { proxy: freshProxy } = await import("@/proxy");
    const request = () =>
      freshProxy(new NextRequest("https://www.example.com/stories/2/"));

    await expect(request()).resolves.toMatchObject({ status: 200 });
    await expect(request()).resolves.toMatchObject({ status: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("passes through the category archive route without querying Sanity", async () => {
    const { proxy: freshProxy } = await import("@/proxy");

    const response = await freshProxy(
      new NextRequest(
        "https://www.example.com/stories/category/categories/",
      ),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    "/stories/category/categories/1",
    "/stories/category/categories/abc",
    "/stories/category/categories/2/extra",
    "/stories/category/categories/2/3",
  ])("rejects malformed category route %s", async (pathname) => {
    const { proxy: freshProxy } = await import("@/proxy");

    const response = await freshProxy(
      new NextRequest(`https://www.example.com${pathname}`),
    );

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("uses the full category count at the 12/13-post boundary", async () => {
    fetchMock.mockResolvedValueOnce([
      { postCount: 12, slug: "categories" },
    ]);
    const { proxy: freshProxy } = await import("@/proxy");
    const request = () =>
      freshProxy(
        new NextRequest(
          "https://www.example.com/stories/category/categories/2/",
        ),
      );

    expect((await request()).status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("keeps category counts isolated by slug", async () => {
    fetchMock.mockResolvedValueOnce([
      { postCount: 12, slug: "categories" },
      { postCount: 13, slug: "buyer-education" },
    ]);
    const { proxy: freshProxy } = await import("@/proxy");

    const serviceTypesResponse = await freshProxy(
      new NextRequest(
        "https://www.example.com/stories/category/categories/2/",
      ),
    );
    const buyerEducationResponse = await freshProxy(
      new NextRequest(
        "https://www.example.com/stories/category/buyer-education/2/",
      ),
    );

    expect(serviceTypesResponse.status).toBe(404);
    expect(buyerEducationResponse.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("passes through unknown category slugs from the cached snapshot", async () => {
    fetchMock.mockResolvedValueOnce([
      { postCount: 13, slug: "categories" },
    ]);
    const { proxy: freshProxy } = await import("@/proxy");

    await freshProxy(
      new NextRequest(
        "https://www.example.com/stories/category/categories/2/",
      ),
    );
    const response = await freshProxy(
      new NextRequest(
        "https://www.example.com/stories/category/made-up/2/",
      ),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("does not query Sanity for validated draft-mode category pagination", async () => {
    vi.stubEnv("__NEXT_PREVIEW_MODE_ID", "preview-id");
    const { proxy: freshProxy } = await import("@/proxy");

    const response = await freshProxy(
      new NextRequest(
        "https://www.example.com/stories/category/categories/2/",
        { headers: { cookie: "__prerender_bypass=preview-id" } },
      ),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("shares one category snapshot request across concurrent cache misses", async () => {
    let resolveFetch!: (value: Array<{ postCount: number; slug: string }>) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Array<{ postCount: number; slug: string }>>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const { proxy: freshProxy } = await import("@/proxy");
    const requests = ["categories", "buyer-education", "requirements"].map(
      (slug) =>
        freshProxy(
          new NextRequest(
            `https://www.example.com/stories/category/${slug}/2/`,
          ),
        ),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveFetch([
      { postCount: 13, slug: "categories" },
      { postCount: 13, slug: "buyer-education" },
      { postCount: 13, slug: "requirements" },
    ]);

    const responses = await Promise.all(requests);
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
  });

  test("refreshes a stale category snapshot after the TTL", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    fetchMock
      .mockResolvedValueOnce([{ postCount: 12, slug: "categories" }])
      .mockResolvedValueOnce([{ postCount: 13, slug: "categories" }]);
    const { proxy: freshProxy } = await import("@/proxy");
    const request = () =>
      freshProxy(
        new NextRequest(
          "https://www.example.com/stories/category/categories/2/",
        ),
      );

    expect((await request()).status).toBe(404);
    vi.advanceTimersByTime(59_999);
    expect((await request()).status).toBe(404);
    vi.advanceTimersByTime(1);
    expect((await request()).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("fails open and clears a rejected category snapshot refresh", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("Sanity unavailable"))
      .mockResolvedValueOnce([{ postCount: 13, slug: "categories" }]);
    const { proxy: freshProxy } = await import("@/proxy");
    const request = () =>
      freshProxy(
        new NextRequest(
          "https://www.example.com/stories/category/categories/2/",
        ),
      );

    await expect(request()).resolves.toMatchObject({ status: 200 });
    await expect(request()).resolves.toMatchObject({ status: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("builds category counts from the shared published-post filter", () => {
    expect(BLOG_CATEGORY_POST_COUNTS_QUERY).toContain(publishedPostFilter);
  });
});

describe("unknown /go addresses", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  async function requestGo(path: string, init?: { headers: HeadersInit }) {
    const { proxy: freshProxy } = await import("@/proxy");
    return freshProxy(new NextRequest(`https://www.example.com${path}`, init));
  }

  test("sends an unknown code to Ask about camp with its tags", async () => {
    fetchMock.mockResolvedValueOnce({ page: false, clinic: null });

    const response = await requestGo("/go/spring-fair/");

    expect(fetchMock).toHaveBeenCalledWith(GO_ADDRESS_QUERY, {
      slug: "go/spring-fair",
      code: "spring-fair",
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.example.com/ask-about-camp?utm_source=spring-fair&utm_medium=qr-card",
    );
  });

  test("passes a published /go page through", async () => {
    fetchMock.mockResolvedValueOnce({ page: true, clinic: null });

    const response = await requestGo("/go/events");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  test.each([
    "/go/Spring_Fair",
    "/go/caf%C3%A9",
    "/go/fair/2026",
    "/go/card.png",
  ])("tags the badly formed code %s as unknown", async (path) => {
    fetchMock.mockResolvedValue({ page: false, clinic: null });

    const response = await requestGo(path);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.example.com/ask-about-camp?utm_source=unknown&utm_medium=qr-card",
    );
  });

  test("leaves draft-only /go pages to the page renderer in draft mode", async () => {
    vi.stubEnv("__NEXT_PREVIEW_MODE_ID", "preview-id");
    fetchMock.mockResolvedValueOnce({ page: true, clinic: null });

    const response = await requestGo("/go/new-card", {
      headers: { cookie: "__prerender_bypass=preview-id" },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      GO_ADDRESS_QUERY,
      { slug: "go/new-card", code: "new-card" },
      expect.objectContaining({ perspective: "drafts", useCdn: false, stega: false }),
    );
  });

  test("leaves an unknown address to the page renderer in draft mode, untagged", async () => {
    vi.stubEnv("__NEXT_PREVIEW_MODE_ID", "preview-id");
    fetchMock.mockResolvedValueOnce({ page: false, clinic: null });

    const response = await requestGo("/go/spring-fair", {
      headers: { cookie: "__prerender_bypass=preview-id" },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  test("does not treat a wrong draft-mode cookie as draft mode", async () => {
    vi.stubEnv("__NEXT_PREVIEW_MODE_ID", "preview-id");
    fetchMock.mockResolvedValueOnce({ page: false, clinic: null });

    const response = await requestGo("/go/spring-fair", {
      headers: { cookie: "__prerender_bypass=guess" },
    });

    expect(fetchMock).toHaveBeenCalledWith(GO_ADDRESS_QUERY, {
      slug: "go/spring-fair",
      code: "spring-fair",
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.example.com/ask-about-camp?utm_source=spring-fair&utm_medium=qr-card",
    );
  });

  test("fails open when Sanity cannot answer", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Sanity unavailable"));

    const response = await requestGo("/go/events");

    expect(response.status).toBe(200);
  });
});

describe("clinic /go addresses", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.resetModules();
  });

  async function request(path: string) {
    const { proxy: freshProxy } = await import("@/proxy");
    return freshProxy(new NextRequest(`https://www.example.com${path}`));
  }

  test("without Clinic settings, sends a clinic without its own page to /go/doctor, tagged", async () => {
    fetchMock.mockResolvedValueOnce({
      page: false,
      clinic: { hasOwnPage: false },
      generalPageSlug: null,
    });

    const response = await request("/go/example-clinic");

    expect(fetchMock).toHaveBeenCalledWith(GO_ADDRESS_QUERY, {
      slug: "go/example-clinic",
      code: "example-clinic",
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.example.com/go/doctor?utm_source=example-clinic&utm_medium=qr-card&utm_campaign=clinic",
    );
  });

  test("sends a clinic without its own page to the general page from Clinic settings", async () => {
    fetchMock.mockResolvedValueOnce({
      page: false,
      clinic: { hasOwnPage: false },
      generalPageSlug: "go/clinics",
    });

    const response = await request("/go/example-clinic");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.example.com/go/clinics?utm_source=example-clinic&utm_medium=qr-card&utm_campaign=clinic",
    );
  });

  test("tags a clinic with its own page at its own address first", async () => {
    fetchMock.mockResolvedValueOnce({ page: false, clinic: { hasOwnPage: true } });

    const response = await request("/go/example-clinic");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.example.com/go/example-clinic?utm_source=example-clinic&utm_medium=qr-card&utm_campaign=clinic",
    );
  });

  test("shows the clinic's own page at its tagged address", async () => {
    fetchMock.mockResolvedValueOnce({ page: false, clinic: { hasOwnPage: true } });

    const response = await request(
      "/go/example-clinic?utm_source=example-clinic&utm_medium=qr-card&utm_campaign=clinic",
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://www.example.com/clinic-page/example-clinic",
    );
  });

  test("a page at the same address wins over a clinic", async () => {
    fetchMock.mockResolvedValueOnce({ page: true, clinic: { hasOwnPage: false } });

    const response = await request("/go/example-clinic");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
  });

  test("looks up no clinic for an address of more than one segment", async () => {
    fetchMock.mockResolvedValueOnce({ page: false, clinic: null });

    await request("/go/example/clinic");

    expect(fetchMock).toHaveBeenCalledWith(GO_ADDRESS_QUERY, {
      slug: "go/example/clinic",
      code: "",
    });
  });

  test("answers 404 when the clinic page route is opened directly", async () => {
    const response = await request("/clinic-page/example-clinic");

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("lets its own rewrite to a clinic page through when the request comes back to it", async () => {
    const { proxy: freshProxy } = await import("@/proxy");
    const response = await freshProxy(
      new NextRequest("https://www.example.com/clinic-page/example-clinic", {
        headers: { "x-setebaid-clinic-page": "1" },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("clinic /go addresses in draft mode (Presentation)", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.resetModules();
    vi.stubEnv("__NEXT_PREVIEW_MODE_ID", "preview-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  async function preview(path: string) {
    const { proxy: freshProxy } = await import("@/proxy");
    return freshProxy(
      new NextRequest(`https://www.example.com${path}`, {
        headers: { cookie: "__prerender_bypass=preview-id" },
      }),
    );
  }

  test("reads the clinic and Clinic settings with drafts", async () => {
    vi.stubEnv("SANITY_API_READ_TOKEN", "read-token");
    fetchMock.mockResolvedValueOnce({ page: false, clinic: { hasOwnPage: true } });

    await preview("/go/example-clinic");

    expect(fetchMock).toHaveBeenCalledWith(
      GO_ADDRESS_QUERY,
      { slug: "go/example-clinic", code: "example-clinic" },
      { perspective: "drafts", useCdn: false, stega: false, token: "read-token" },
    );
  });

  test("shows a clinic's own page at its address straight away, untagged", async () => {
    fetchMock.mockResolvedValueOnce({ page: false, clinic: { hasOwnPage: true } });

    const response = await preview("/go/example-clinic");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      "https://www.example.com/clinic-page/example-clinic",
    );
  });

  test("sends a clinic without its own page to the general page, untagged", async () => {
    fetchMock.mockResolvedValueOnce({
      page: false,
      clinic: { hasOwnPage: false },
      generalPageSlug: "go/clinics",
    });

    const response = await preview("/go/example-clinic");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://www.example.com/go/clinics");
  });

  test("falls back to /go/doctor without Clinic settings", async () => {
    fetchMock.mockResolvedValueOnce({
      page: false,
      clinic: { hasOwnPage: false },
      generalPageSlug: null,
    });

    const response = await preview("/go/example-clinic");

    expect(response.headers.get("location")).toBe("https://www.example.com/go/doctor");
  });

  test("a page at the same address still wins over a clinic", async () => {
    fetchMock.mockResolvedValueOnce({ page: true, clinic: { hasOwnPage: true } });

    const response = await preview("/go/doctor");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
  });

  test("recognises a signed draft-mode cookie where Next gives no preview id", async () => {
    vi.stubEnv("__NEXT_PREVIEW_MODE_ID", "");
    vi.stubEnv("SANITY_API_READ_TOKEN", "read-token");
    const { signDraftModeCookie } = await import("@/lib/draft-mode-signature");
    const signature = await signDraftModeCookie("node-preview-id", "read-token");
    fetchMock.mockResolvedValue({ page: false, clinic: { hasOwnPage: true } });
    const { proxy: freshProxy } = await import("@/proxy");
    const go = (cookie: string) =>
      freshProxy(
        new NextRequest("https://www.example.com/go/example-clinic", { headers: { cookie } }),
      );

    const signed = await go(`__prerender_bypass=node-preview-id; setebaid-draft-mode=${signature}`);
    expect(signed.headers.get("x-middleware-rewrite")).toBe(
      "https://www.example.com/clinic-page/example-clinic",
    );

    // Unsigned, or signed for another value: a visitor, tagged as usual.
    for (const cookie of [
      "__prerender_bypass=node-preview-id",
      `__prerender_bypass=guessed-id; setebaid-draft-mode=${signature}`,
    ]) {
      const response = await go(cookie);
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(
        "https://www.example.com/go/example-clinic?utm_source=example-clinic&utm_medium=qr-card&utm_campaign=clinic",
      );
    }
  });

  test("lets the clinic page route through, for the rewrite the dev server sends back through the proxy", async () => {
    const response = await preview("/clinic-page/example-clinic");

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("answers 404 for the clinic page route with an unvalidated draft-mode cookie", async () => {
    const { proxy: freshProxy } = await import("@/proxy");
    const response = await freshProxy(
      new NextRequest("https://www.example.com/clinic-page/example-clinic", {
        headers: { cookie: "__prerender_bypass=guess" },
      }),
    );

    expect(response.status).toBe(404);
  });

  test("fails open when Sanity cannot answer", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Sanity unavailable"));

    const response = await preview("/go/example-clinic");

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });
});

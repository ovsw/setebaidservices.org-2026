import { afterEach, describe, expect, test, vi } from "vitest";

import { isSignedDraftModeCookie, signDraftModeCookie } from "@/lib/draft-mode-signature";

describe("draft-mode cookie signature", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("accepts the signature made for the same value and secret", async () => {
    const signature = await signDraftModeCookie("preview-id", "secret");
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
    await expect(isSignedDraftModeCookie("preview-id", signature!, "secret")).resolves.toBe(true);
  });

  test("rejects another value, another secret, or a missing part", async () => {
    const signature = (await signDraftModeCookie("preview-id", "secret"))!;
    await expect(isSignedDraftModeCookie("guessed-id", signature, "secret")).resolves.toBe(false);
    await expect(isSignedDraftModeCookie("preview-id", signature, "other")).resolves.toBe(false);
    await expect(isSignedDraftModeCookie("preview-id", undefined, "secret")).resolves.toBe(false);
    await expect(isSignedDraftModeCookie(undefined, signature, "secret")).resolves.toBe(false);
    await expect(isSignedDraftModeCookie("preview-id", signature.slice(1), "secret")).resolves.toBe(false);
  });

  test("signs with the Sanity read token, and nothing without it", async () => {
    vi.stubEnv("SANITY_API_READ_TOKEN", "secret");
    await expect(signDraftModeCookie("preview-id")).resolves.toBe(
      await signDraftModeCookie("preview-id", "secret"),
    );

    vi.stubEnv("SANITY_API_READ_TOKEN", "");
    await expect(signDraftModeCookie("preview-id")).resolves.toBeNull();
    await expect(isSignedDraftModeCookie("preview-id", "abc")).resolves.toBe(false);
  });
});

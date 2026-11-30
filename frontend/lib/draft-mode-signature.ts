// Lets the proxy tell a real draft-mode session from any other
// `__prerender_bypass` cookie.
//
// Next validates that cookie against its preview id, which pages see through
// draftMode(). The proxy runs on the Node.js runtime, where Next does not hand
// it the id: Next's build sets process.env.__NEXT_PREVIEW_MODE_ID for the Edge
// runtime only, and on the dev server the proxy never saw draft mode. So the
// enable route signs the cookie's value with a server secret and the proxy
// checks that signature.

export const DRAFT_MODE_COOKIE = "__prerender_bypass";
export const DRAFT_MODE_SIGNATURE_COOKIE = "setebaid-draft-mode";

const encoder = new TextEncoder();

function draftModeSecret() {
  return process.env.SANITY_API_READ_TOKEN || undefined;
}

async function hmac(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`setebaid-draft-mode:${message}`),
  );
  return Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** The signature for a draft-mode cookie's value, or null without a secret. */
export async function signDraftModeCookie(
  value: string,
  secret = draftModeSecret(),
): Promise<string | null> {
  if (!value || !secret) return null;
  return hmac(secret, value);
}

/** Whether `signature` is the enable route's signature for `value`. */
export async function isSignedDraftModeCookie(
  value: string | undefined,
  signature: string | undefined,
  secret = draftModeSecret(),
): Promise<boolean> {
  if (!value || !signature) return false;
  const expected = await signDraftModeCookie(value, secret);
  if (!expected || expected.length !== signature.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ signature.charCodeAt(index);
  }
  return difference === 0;
}

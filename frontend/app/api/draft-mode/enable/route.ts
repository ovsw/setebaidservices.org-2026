import { cookies, draftMode } from "next/headers";
import { defineEnableDraftMode } from "next-sanity/draft-mode";
import {
  DRAFT_MODE_COOKIE,
  DRAFT_MODE_SIGNATURE_COOKIE,
  signDraftModeCookie,
} from "@/lib/draft-mode-signature";
import { client } from "@/sanity/lib/client";
import { token } from "@/sanity/lib/token";

const missingTokenMessage =
  "Missing SANITY_API_READ_TOKEN. Add it to frontend/.env.local to use Sanity Presentation draft previews.";

const draftModeHandler = token
  ? defineEnableDraftMode({
      client: client.withConfig({ token }),
    })
  : {
      GET: () => {
        console.error(missingTokenMessage);
        return new Response(missingTokenMessage, { status: 500 });
      },
    };

// next-sanity (13.1.3+) gives draft-mode cookies the CHIPS `Partitioned`
// attribute when Presentation enables them in its cross-site iframe. A
// partitioned cookie stays inside that iframe, so Presentation's "Open preview"
// window (a top-level tab) loads without draft mode. Hiding the iframe signal
// restores unpartitioned SameSite=None cookies, which Chromium shares with the
// window. Safari rejects those cookies in the iframe; editors use Chromium.
export async function GET(request: Request) {
  const headers = new Headers(request.headers);
  headers.delete("sec-fetch-dest");
  try {
    return await draftModeHandler.GET(new Request(request.url, { headers }));
  } finally {
    // The handler ends with a redirect, which Next throws; cookies set here
    // still go out with it.
    await signDraftModeSession();
  }
}

/**
 * Once draft mode is on, signs its cookie so the proxy can recognise the
 * session (lib/draft-mode-signature.ts). Same attributes as the draft-mode
 * cookie, which this route keeps unpartitioned.
 */
async function signDraftModeSession() {
  if (!(await draftMode()).isEnabled) return;
  const jar = await cookies();
  const value = jar.get(DRAFT_MODE_COOKIE)?.value;
  const signature = value ? await signDraftModeCookie(value) : null;
  if (!signature) return;
  const isSecure = process.env.NODE_ENV === "production";
  jar.set({
    name: DRAFT_MODE_SIGNATURE_COOKIE,
    value: signature,
    httpOnly: true,
    path: "/",
    secure: isSecure,
    sameSite: isSecure ? "none" : "lax",
  });
}

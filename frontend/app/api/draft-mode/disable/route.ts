import { cookies, draftMode } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { DRAFT_MODE_SIGNATURE_COOKIE } from "@/lib/draft-mode-signature";

export async function GET(request: NextRequest) {
  (await draftMode()).disable();
  (await cookies()).delete(DRAFT_MODE_SIGNATURE_COOKIE);
  return NextResponse.redirect(new URL("/", request.url));
}

import { type NextRequest, NextResponse } from "next/server";
import { LAST_PLACE_COOKIE, parsePlace, placeToSearch } from "@/lib/bank-feed/place";

/**
 * Sends the bare address to wherever this browser last was, before anything renders. The cookie is
 * parsed and written out again, never used as a URL, so it can only lead to a place in this app.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.searchParams.has("client")) return NextResponse.next();
  const last = request.cookies.get(LAST_PLACE_COOKIE)?.value ?? "";
  const url = request.nextUrl.clone();
  url.search = placeToSearch(parsePlace(new URLSearchParams(last)));
  return NextResponse.redirect(url, { status: 307, headers: { "Cache-Control": "no-store" } });
}

export const config = { matcher: "/" };

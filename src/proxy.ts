import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { locationPages } from "@/db/schema";
import { NextResponse, type NextRequest } from "next/server";
import { staticRedirectTarget } from "@/lib/redirects";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const staticTarget = staticRedirectTarget(pathname);
  if (staticTarget) {
    const url = request.nextUrl.clone();
    url.pathname = staticTarget;
    return NextResponse.redirect(url, 301);
  }
  if (/^\/city\/[a-z0-9%-]+\/?$/i.test(pathname) && /%20/i.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(/(?:%20|-)+/gi, "-").replace(/\/?$/, "/");
    const [published] = await getDb().select({ id: locationPages.id }).from(locationPages)
      .where(and(eq(locationPages.path, url.pathname.slice(1, -1)), eq(locationPages.status, "published"))).limit(1);
    if (published) return NextResponse.redirect(url, 301);
  }
  if (!pathname.startsWith("/admin")) {
    const headers = new Headers(request.headers);
    headers.set("x-site-pathname", pathname);
    const response = NextResponse.next({ request: { headers } });
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    if (host && host.split(":")[0].toLowerCase().endsWith(".vercel.app")) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return response;
  }
  if (pathname.startsWith("/admin/login")) return NextResponse.next();
  if (request.cookies.get("jh_session")?.value) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*", "/((?!admin/|api/|_next/|.*\\..*).*)"],
};

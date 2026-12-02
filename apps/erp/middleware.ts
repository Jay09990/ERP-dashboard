import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Public files in the app's public directory must not be redirected to login.
  if (/\.[^/]+$/.test(pathname)) {
    return NextResponse.next();
  }

  // Marker only; the real bearer token is stored in localStorage.
  const sessionCookie = request.cookies.get("altrex_auth");

  // Public routes that don't require authentication
  const publicRoutes = ["/login"];
  const isPublicRoute = publicRoutes.some((route) => pathname === route);

  // If visiting login with clear/logout query param, clear cookie and render login page
  if (
    isPublicRoute &&
    (searchParams.has("logout") || searchParams.has("clear"))
  ) {
    const response = NextResponse.next();
    response.cookies.set("altrex_auth", "", {
      path: "/",
      expires: new Date(0),
    });
    return response;
  }

  // If user is not authenticated and trying to access protected route
  if (!sessionCookie && !isPublicRoute && pathname !== "/") {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    // Return to this page after signing in (path only; the login form
    // validates it before redirecting).
    loginUrl.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(loginUrl);
  }

  // If user is authenticated and trying to access auth routes (without clear flag)
  if (
    sessionCookie &&
    isPublicRoute &&
    !searchParams.has("logout") &&
    !searchParams.has("clear")
  ) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};

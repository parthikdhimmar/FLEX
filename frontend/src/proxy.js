import { NextResponse } from "next/server";

const protectedRoutes = [
  "/profile",
  "/orders",
  "/ratings-reviews",
  "/saved-addresses",
  "/settings",
  "/track-order",
  "/cancel-order",
  "/return-request",
];

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const isProtected = protectedRoutes.some((route) =>
    pathname === route || pathname.startsWith(`${route}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const token = request.cookies.get("flex_token")?.value;
  if (token) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/profile/:path*",
    "/orders/:path*",
    "/ratings-reviews/:path*",
    "/saved-addresses/:path*",
    "/settings/:path*",
    "/track-order/:path*",
    "/cancel-order/:path*",
    "/return-request/:path*",
  ],
};

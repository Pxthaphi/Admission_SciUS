import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = !!req.auth;
  const role = req.auth?.user?.role;

  // Public routes
  if (pathname === "/" || pathname === "/login") {
    if (isLoggedIn && pathname === "/login") {
      const redirectUrl = role === "student" ? "/student/profile" : "/admin/dashboard";
      return NextResponse.redirect(new URL(redirectUrl, req.url));
    }
    return NextResponse.next();
  }

  // Protected routes
  if (!isLoggedIn) {
    // Staff areas land on the staff sign-in form; everything else on the student one
    const loginUrl = new URL("/login", req.url);
    if (pathname.startsWith("/admin")) loginUrl.searchParams.set("staff", "");
    return NextResponse.redirect(loginUrl);
  }

  // Admin routes
  if (pathname.startsWith("/admin") && role === "student") {
    return NextResponse.redirect(new URL("/student/profile", req.url));
  }

  // Student routes
  if (pathname.startsWith("/student") && role !== "student") {
    return NextResponse.redirect(new URL("/admin/dashboard", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};

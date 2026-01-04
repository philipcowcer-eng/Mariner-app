import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
    const { nextUrl } = req;
    const isLoggedIn = !!req.auth;

    // Public routes that don't require authentication
    const publicRoutes = ["/login", "/api/auth", "/api/health"];
    const isPublicRoute = publicRoutes.some(route =>
        nextUrl.pathname === route || nextUrl.pathname.startsWith(route + "/")
    );

    // API routes (except public ones)
    const isApiRoute = nextUrl.pathname.startsWith("/api");

    // If not logged in and trying to access protected route
    if (!isLoggedIn && !isPublicRoute) {
        if (isApiRoute) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        return NextResponse.redirect(new URL("/login", nextUrl));
    }

    // If logged in and trying to access login page, redirect to dashboard
    if (isLoggedIn && nextUrl.pathname === "/login") {
        return NextResponse.redirect(new URL("/dashboard", nextUrl));
    }

    return NextResponse.next();
});

export const config = {
    matcher: [
        // Match all routes except static files
        "/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.svg$).*)",
    ],
};

import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

/**
 * Get the authenticated user's ID from NextAuth session.
 * Returns null if not authenticated.
 */
export async function getAuthUserId(): Promise<string | null> {
    const session = await auth();
    return session?.user?.id || null;
}

/**
 * Require authentication for API routes.
 * Returns the user ID if authenticated, or a 401 response if not.
 */
export async function requireAuth(): Promise<
    { userId: string } | { error: NextResponse }
> {
    const userId = await getAuthUserId();
    if (!userId) {
        return {
            error: NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            ),
        };
    }
    return { userId };
}

/**
 * Require authentication for server components.
 * Returns the user ID if authenticated, or null to trigger redirect.
 */
export async function getSessionUserId(): Promise<string | null> {
    const session = await auth();
    return session?.user?.id || null;
}

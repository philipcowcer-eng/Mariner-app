import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

// GET current user from NextAuth session
export async function GET() {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ user: null }, { status: 200 });
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            goals: true,
            tasks: {
                where: { status: "pending" },
                orderBy: { deadline: "asc" },
            },
        },
    });

    if (!user) {
        return NextResponse.json({ user: null }, { status: 200 });
    }

    return NextResponse.json({ user });
}

// Note: Login/Signup is handled by NextAuth at /api/auth/[...nextauth]
// and /api/auth/register for credentials signup

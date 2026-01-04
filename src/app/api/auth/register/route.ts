import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { rateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import { validateBody, registerSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
    // Rate limit registration attempts
    const clientIp = getClientIp(request);
    const rateLimitResult = rateLimit(`register:${clientIp}`, RATE_LIMITS.auth);

    if (!rateLimitResult.success) {
        return NextResponse.json(
            { error: "Too many attempts. Please try again later." },
            { status: 429 }
        );
    }

    // Validate input with Zod
    const validation = await validateBody(request, registerSchema);
    if (!validation.success) {
        return NextResponse.json(
            { error: validation.error },
            { status: 400 }
        );
    }

    const { email, password, name } = validation.data;

    try {

        // Check if user already exists
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            return NextResponse.json(
                { error: "Email already registered" },
                { status: 409 }
            );
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const user = await prisma.user.create({
            data: {
                email,
                name,
                password: hashedPassword,
            },
        });

        return NextResponse.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
            },
        });
    } catch (error) {
        console.error("Registration error:", error);
        return NextResponse.json(
            { error: "Failed to create account" },
            { status: 500 }
        );
    }
}

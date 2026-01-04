import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
    const startTime = Date.now();

    const health: {
        status: "ok" | "degraded" | "error";
        timestamp: string;
        uptime: number;
        checks: Record<string, { status: string; latency?: number; error?: string }>;
    } = {
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        checks: {},
    };

    // Check database connectivity
    try {
        const dbStart = Date.now();
        await prisma.$queryRaw`SELECT 1`;
        health.checks.database = {
            status: "ok",
            latency: Date.now() - dbStart,
        };
    } catch (error) {
        health.status = "degraded";
        health.checks.database = {
            status: "error",
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }

    // Check AI provider configuration
    const hasGeminiKey = !!process.env.GEMINI_API_KEY;
    health.checks.ai = {
        status: hasGeminiKey ? "ok" : "not_configured",
    };

    // Overall latency
    health.checks.api = {
        status: "ok",
        latency: Date.now() - startTime,
    };

    const httpStatus = health.status === "ok" ? 200 : health.status === "degraded" ? 503 : 500;

    return NextResponse.json(health, { status: httpStatus });
}

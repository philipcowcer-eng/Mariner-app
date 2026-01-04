import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateBody, createTaskSchema } from "@/lib/validation";
import { requireAuth } from "@/lib/auth-utils";

// GET all tasks for current user, optionally filtered by date range
export async function GET(request: NextRequest) {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    const searchParams = request.nextUrl.searchParams;
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const status = searchParams.get("status");

    const whereClause: Record<string, unknown> = { userId };

    if (status) {
        whereClause.status = status;
    }

    if (start && end) {
        whereClause.deadline = {
            gte: new Date(start),
            lte: new Date(end),
        };
    }

    try {
        const tasks = await prisma.task.findMany({
            where: whereClause,
            orderBy: [{ priority: "desc" }, { deadline: "asc" }],
            include: { goal: true },
        });

        return NextResponse.json({ tasks });
    } catch (error) {
        console.error("Failed to fetch tasks:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// POST create new task
export async function POST(request: NextRequest) {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    // Validate and sanitize input
    const validation = await validateBody(request, createTaskSchema);
    if (!validation.success) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { title, type, description, deadline, goalId, priority } = validation.data;

    try {
        const task = await prisma.task.create({
            data: {
                title,
                type: type || "Personal",
                description: description || null,
                deadline: deadline ? new Date(deadline) : null,
                goalId: goalId || null,
                priority: priority || "medium",
                userId,
            },
        });

        return NextResponse.json({ task });
    } catch (error) {
        console.error("Failed to create task:", error);
        return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
    }
}

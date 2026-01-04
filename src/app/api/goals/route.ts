import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

// GET all goals for current user
export async function GET() {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    try {
        const goals = await prisma.goal.findMany({
            where: { userId },
            include: {
                linkedTasks: {
                    select: {
                        id: true,
                        title: true,
                        type: true,
                        status: true,
                        priority: true,
                        deadline: true
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        // Calculate dynamic progress
        const goalsWithProgress = goals.map(goal => {
            const totalTasks = goal.linkedTasks.length;
            const doneTasks = goal.linkedTasks.filter(t => t.status === "done").length;
            const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

            return {
                ...goal,
                progress,
                taskCount: totalTasks,
                doneCount: doneTasks,
            };
        });

        return NextResponse.json({ goals: goalsWithProgress });
    } catch (error) {
        console.error("Failed to fetch goals:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// POST create new goal
export async function POST(request: NextRequest) {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    try {
        const body = await request.json();
        const { title, type, description, startDate, targetDate } = body;

        if (!title) {
            return NextResponse.json({ error: "Title is required" }, { status: 400 });
        }

        const goal = await prisma.goal.create({
            data: {
                userId,
                title,
                type: type || "Week",
                description: description || null,
                startDate: startDate ? new Date(startDate) : null,
                targetDate: targetDate ? new Date(targetDate) : null,
                progress: 0,
            },
        });

        return NextResponse.json({ goal }, { status: 201 });
    } catch (error) {
        console.error("Failed to create goal:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

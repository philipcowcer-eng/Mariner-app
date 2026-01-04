import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function POST() {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        // Get the most recent daily plan for the user
        const todaysPlan = await prisma.plan.findFirst({
            where: {
                userId,
                type: "daily",
            },
            orderBy: {
                date: "desc",
            },
        });

        if (!todaysPlan) {
            return NextResponse.json({ error: "No plan found" }, { status: 404 });
        }

        // Check if the plan is from today (within 24 hours)
        const planDate = new Date(todaysPlan.date);
        const now = new Date();
        const hoursSincePlan = (now.getTime() - planDate.getTime()) / (1000 * 60 * 60);

        if (hoursSincePlan > 24) {
            return NextResponse.json({ error: "No plan found for today" }, { status: 404 });
        }

        // Parse the plan content
        let planContent;
        try {
            planContent = JSON.parse(todaysPlan.content);
        } catch {
            return NextResponse.json({ error: "Invalid plan content" }, { status: 500 });
        }

        // Get current task IDs in the plan
        const currentTaskIds = new Set(
            (planContent.top_5 || planContent.top_3 || []).map((t: { task_id: string }) => t.task_id)
        );

        // Get pending tasks that are NOT in the current plan
        const pendingTasks = await prisma.task.findMany({
            where: {
                userId,
                status: "pending",
                id: { notIn: Array.from(currentTaskIds) as string[] },
            },
        });

        // Custom sort: high > medium > low priority, then by deadline, then by creation date
        const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };

        pendingTasks.sort((a, b) => {
            // Priority first (high > medium > low)
            const priorityDiff = (priorityOrder[a.priority] ?? 2) - (priorityOrder[b.priority] ?? 2);
            if (priorityDiff !== 0) return priorityDiff;

            // Then deadline (earliest first, null deadlines last)
            if (a.deadline && b.deadline) {
                return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
            }
            if (a.deadline && !b.deadline) return -1;
            if (!a.deadline && b.deadline) return 1;

            // Then creation date (oldest first)
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        });

        if (pendingTasks.length === 0) {
            return NextResponse.json({
                message: "No more pending tasks to add!",
                success: false,
            });
        }

        const nextTask = pendingTasks[0];

        // Add the task to the plan
        const newTaskEntry = {
            task_id: nextTask.id,
            slot_time: "Added",
            justification: "Added to queue after completing previous tasks",
        };

        if (!planContent.top_5) {
            planContent.top_5 = [];
        }
        planContent.top_5.push(newTaskEntry);

        // Update the plan in the database
        await prisma.plan.update({
            where: { id: todaysPlan.id },
            data: { content: JSON.stringify(planContent) },
        });

        return NextResponse.json({
            success: true,
            task: {
                id: nextTask.id,
                title: nextTask.title,
                type: nextTask.type,
            },
        });
    } catch (error) {
        console.error("Add next task error:", error);
        return NextResponse.json({ error: "Failed to add next task" }, { status: 500 });
    }
}

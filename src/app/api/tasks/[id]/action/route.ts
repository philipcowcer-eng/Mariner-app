import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

// POST /api/tasks/[id]/action
// Body: { action: "complete" | "blocked" | "reschedule" | "cancel" }
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: taskId } = await params;
    const { action } = await request.json();

    // Find the task and verify ownership
    const task = await prisma.task.findFirst({
        where: { id: taskId, userId },
    });

    if (!task) {
        return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    let updatedTask;
    let replacementTask = null;

    switch (action) {
        case "complete":
            // Mark task as done
            updatedTask = await prisma.task.update({
                where: { id: taskId },
                data: { status: "done" },
            });
            break;

        case "blocked":
            // Push task back 1 day
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            updatedTask = await prisma.task.update({
                where: { id: taskId },
                data: {
                    status: "pending",
                    deadline: tomorrow,
                },
            });
            // Find a replacement task to add to today's queue
            replacementTask = await findReplacementTask(userId, taskId);
            break;

        case "reschedule":
            // Lower priority and keep pending
            const newPriority = task.priority === "high" ? "medium" : task.priority === "medium" ? "low" : "low";
            updatedTask = await prisma.task.update({
                where: { id: taskId },
                data: {
                    status: "pending",
                    priority: newPriority,
                },
            });
            // Find a replacement task
            replacementTask = await findReplacementTask(userId, taskId);
            break;

        case "cancel":
            // Mark task as dropped/cancelled
            updatedTask = await prisma.task.update({
                where: { id: taskId },
                data: { status: "dropped" },
            });
            // Find a replacement task
            replacementTask = await findReplacementTask(userId, taskId);
            break;

        default:
            return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    // If we found a replacement, add it to today's plan
    if (replacementTask) {
        await addTaskToTodaysPlan(userId, replacementTask.id);
    }

    return NextResponse.json({
        success: true,
        action,
        task: updatedTask,
        replacementTask: replacementTask ? {
            id: replacementTask.id,
            title: replacementTask.title,
            type: replacementTask.type,
        } : null,
    });
}

// Find the next best task to add as a replacement
async function findReplacementTask(userId: string, excludeTaskId: string) {
    // Get today's plan to see what's already scheduled
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todaysPlan = await prisma.plan.findFirst({
        where: {
            userId,
            type: "daily",
            date: { gte: today },
        },
        orderBy: { date: "desc" },
    });

    // Get IDs of tasks already in today's plan
    const plannedTaskIds: string[] = [];
    if (todaysPlan) {
        try {
            const content = JSON.parse(todaysPlan.content);
            if (content.top_5) {
                plannedTaskIds.push(...content.top_5.map((t: { task_id: string }) => t.task_id));
            }
        } catch {
            // Ignore parse errors
        }
    }

    // Find a pending task not in today's plan
    const replacement = await prisma.task.findFirst({
        where: {
            userId,
            status: "pending",
            id: { notIn: [...plannedTaskIds, excludeTaskId] },
        },
        orderBy: [
            { priority: "desc" },
            { deadline: "asc" },
        ],
    });

    return replacement;
}

// Add a task to today's plan
async function addTaskToTodaysPlan(userId: string, taskId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todaysPlan = await prisma.plan.findFirst({
        where: {
            userId,
            type: "daily",
            date: { gte: today },
        },
        orderBy: { date: "desc" },
    });

    if (!todaysPlan) return;

    try {
        const content = JSON.parse(todaysPlan.content);
        if (!content.top_5) content.top_5 = [];

        // Add the new task
        content.top_5.push({
            task_id: taskId,
            slot_time: "TBD",
            justification: "Added to replace a blocked/cancelled task",
        });

        // Update the plan
        await prisma.plan.update({
            where: { id: todaysPlan.id },
            data: { content: JSON.stringify(content) },
        });
    } catch {
        // Ignore parse errors
    }
}

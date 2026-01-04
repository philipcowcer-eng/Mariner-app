
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

// POST: Shuffle low/medium priority pending tasks
export async function POST() {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        // Get all pending tasks with low/medium priority (include deadlines for swapping)
        const tasks = await prisma.task.findMany({
            where: {
                userId,
                status: "pending",
                priority: { in: ["low", "medium"] },
            },
            select: { id: true, deadline: true, priority: true },
        });

        if (tasks.length <= 1) {
            return NextResponse.json({
                message: "Not enough tasks to remix",
                shuffled: 0,
            });
        }

        // Fisher-Yates shuffle algorithm to create new order
        const shuffledTasks = [...tasks];
        for (let i = shuffledTasks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffledTasks[i], shuffledTasks[j]] = [shuffledTasks[j], shuffledTasks[i]];
        }

        // Swap deadlines: assign original deadlines to shuffled positions
        const originalDeadlines = tasks.map(t => t.deadline);

        // Update each task with a new deadline from the shuffled order
        const updates = shuffledTasks.map((task, index) =>
            prisma.task.update({
                where: { id: task.id },
                data: { deadline: originalDeadlines[index] },
            })
        );

        await Promise.all(updates);

        return NextResponse.json({
            message: `Remixed ${shuffledTasks.length} tasks`,
            shuffled: shuffledTasks.length,
            taskIds: shuffledTasks.map(t => t.id),
        });
    } catch (error) {
        console.error("Failed to remix tasks:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

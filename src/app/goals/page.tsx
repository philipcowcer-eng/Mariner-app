import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import GoalsClient from "./GoalsClient";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function GoalsPage() {
    const userId = await getSessionUserId();

    if (!userId) {
        redirect("/login");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            goals: {
                include: {
                    linkedTasks: {
                        where: { status: "pending" },
                    },
                },
                orderBy: { createdAt: "desc" },
            },
        },
    });

    if (!user) {
        redirect("/login");
    }

    const serializedGoals = user.goals.map((g) => ({
        id: g.id,
        title: g.title,
        type: g.type,
        progress: g.progress,
        startDate: g.startDate?.toISOString() || null,
        targetDate: g.targetDate?.toISOString() || null,
        description: g.description,
        taskCount: g.linkedTasks.length,
        tasks: g.linkedTasks.map((t) => ({
            id: t.id,
            title: t.title,
            type: t.type,
            status: t.status,
            priority: t.priority,
        })),
    }));

    return <GoalsClient goals={serializedGoals} />;
}

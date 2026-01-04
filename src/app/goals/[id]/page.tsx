import { redirect, notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import GoalDetailClient from "./GoalDetailClient";
import { getSessionUserId } from "@/lib/auth-utils";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function GoalDetailPage({ params }: PageProps) {
    const { id } = await params;
    const userId = await getSessionUserId();

    if (!userId) {
        redirect("/login");
    }

    const goal = await prisma.goal.findUnique({
        where: { id },
        include: {
            linkedTasks: {
                orderBy: { deadline: "asc" },
            },
            user: true,
        },
    });

    if (!goal || goal.userId !== userId) {
        notFound();
    }

    const serializedGoal = {
        id: goal.id,
        title: goal.title,
        type: goal.type,
        progress: goal.progress,
        targetDate: goal.targetDate?.toISOString() || null,
        description: goal.description,
    };

    const serializedTasks = goal.linkedTasks.map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
        status: t.status,
        deadline: t.deadline?.toISOString() || null,
        description: t.description,
    }));

    return (
        <GoalDetailClient
            goal={serializedGoal}
            tasks={serializedTasks}
        />
    );
}

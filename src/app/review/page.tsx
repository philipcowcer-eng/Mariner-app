import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import ReviewClient from "./ReviewClient";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function ReviewPage() {
    const userId = await getSessionUserId();

    if (!userId) {
        redirect("/login");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            tasks: {
                where: { status: "pending" },
                orderBy: { deadline: "asc" },
            },
            plans: {
                orderBy: { date: "desc" },
                take: 1,
            },
        },
    });

    if (!user) {
        redirect("/login");
    }

    // Get today's plan tasks
    const todaysPlan = user.plans[0];
    const planContent = todaysPlan ? JSON.parse(todaysPlan.content) : null;
    const plannedTaskIds = planContent?.top_5?.map((t: { task_id: string }) => t.task_id) || [];

    // Filter to show only planned tasks for review (or all if no plan)
    const tasksForReview = plannedTaskIds.length > 0
        ? user.tasks.filter((t) => plannedTaskIds.includes(t.id))
        : user.tasks.slice(0, 5);

    const serializedTasks = tasksForReview.map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
        status: t.status,
    }));

    return (
        <ReviewClient
            userName={user.name || "User"}
            tasks={serializedTasks}
        />
    );
}

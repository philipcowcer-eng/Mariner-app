import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import WeeklyPlanClient from "./WeeklyPlanClient";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function WeeklyPlanPage() {
    const userId = await getSessionUserId();

    if (!userId) {
        redirect("/login");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            tasks: {
                where: { status: "pending" },
            },
            plans: {
                where: { type: "weekly" },
                orderBy: { date: "desc" },
                take: 1,
            },
        },
    });

    if (!user) {
        redirect("/login");
    }

    const weeklyPlan = user.plans[0];
    const planContent = weeklyPlan ? JSON.parse(weeklyPlan.content) : null;

    const serializedTasks = user.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
    }));

    return (
        <WeeklyPlanClient
            userName={user.name || "User"}
            tasks={serializedTasks}
            planContent={planContent}
            planDate={weeklyPlan?.date.toISOString() || null}
        />
    );
}

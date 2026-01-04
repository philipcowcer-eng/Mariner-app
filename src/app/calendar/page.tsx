import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import CalendarClient from "./CalendarClient";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function CalendarPage() {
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
            goals: {
                orderBy: { createdAt: "desc" },
                take: 10,
            },
        },
    });

    if (!user) {
        redirect("/login");
    }

    // Fetch all weekly plans (this week and next week)
    const weeklyPlans = await prisma.plan.findMany({
        where: { userId, type: "weekly" },
        orderBy: { date: "desc" },
        take: 2,
    });

    // Fetch daily plans for the next 14 days
    const twoWeeksFromNow = new Date();
    twoWeeksFromNow.setDate(twoWeeksFromNow.getDate() + 14);

    const dailyPlans = await prisma.plan.findMany({
        where: {
            userId,
            type: "daily",
            date: { lte: twoWeeksFromNow },
        },
        orderBy: { date: "desc" },
    });

    const serializedTasks = user.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
        priority: t.priority,
        deadline: t.deadline?.toISOString() || null,
        startTime: t.startTime?.toISOString() || null,
        goalId: t.goalId,
    }));

    const serializedGoals = user.goals.map((g) => ({
        id: g.id,
        title: g.title,
        type: g.type,
    }));

    const serializedWeeklyPlans = weeklyPlans.map((p) => ({
        id: p.id,
        date: p.date.toISOString(),
        content: p.content,
        type: p.type,
    }));

    const serializedDailyPlans = dailyPlans.map((p) => ({
        id: p.id,
        date: p.date.toISOString(),
        content: p.content,
        type: p.type,
    }));

    return (
        <CalendarClient
            tasks={serializedTasks}
            goals={serializedGoals}
            weeklyPlans={serializedWeeklyPlans}
            dailyPlans={serializedDailyPlans}
        />
    );
}

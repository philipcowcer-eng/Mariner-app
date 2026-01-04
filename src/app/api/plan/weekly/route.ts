import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { ai } from "@/lib/ai-provider";

interface DayPlan {
    date: string;
    tasks: {
        task_id: string;
        slot_time: string;
        type: string;
    }[];
    focus_area: string;
}

interface WeeklyPlanResponse {
    days: DayPlan[];
    summary: string;
    conflicts?: string[];
    aspirational_slots?: number;
    rollover_count?: number;
}

export async function POST() {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch user data including previous weekly plan
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            goals: true,
            tasks: {
                where: { status: "pending" },
                orderBy: { deadline: "asc" },
            },
            plans: {
                where: { type: "weekly" },
                orderBy: { date: "desc" },
                take: 1,
            },
        },
    });

    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check for rollover tasks from previous weekly plan
    const previousWeeklyPlan = user.plans[0];
    let rolloverTaskIds: string[] = [];

    if (previousWeeklyPlan) {
        const prevContent = JSON.parse(previousWeeklyPlan.content);
        const plannedTaskIds: string[] = [];

        if (prevContent.days) {
            for (const day of prevContent.days) {
                if (day.tasks) {
                    plannedTaskIds.push(...day.tasks.map((t: { task_id: string }) => t.task_id));
                }
            }
        }

        // Get tasks that are still pending
        const stillPendingTasks = user.tasks.filter((t) => plannedTaskIds.includes(t.id));
        rolloverTaskIds = stillPendingTasks.map((t) => t.id);
    }

    // Generate dates for the week
    const weekDates = [];
    for (let i = 0; i < 7; i++) {
        const date = new Date();
        date.setDate(date.getDate() + i);
        weekDates.push(date.toISOString().split("T")[0]);
    }

    // Build context
    const context = {
        user_bio: user.bio || "No bio provided",
        current_date: new Date().toISOString().split("T")[0],
        week_dates: weekDates,
        rollover_tasks: rolloverTaskIds.length,
        goals: user.goals.map((g) => ({
            id: g.id,
            title: g.title,
            type: g.type,
            progress: g.progress,
        })),
        tasks: user.tasks.map((t) => ({
            id: t.id,
            title: t.title,
            type: t.type,
            deadline: t.deadline?.toISOString() || null,
            priority: t.priority,
            isRollover: rolloverTaskIds.includes(t.id),
        })),
    };

    const systemPrompt = `You are a strategic weekly planner. Generate a 7-day plan.

TASK COUNT:
- Sunday: 3 tasks (1 Personal + 1 Aspirational + 1 Wildcard)
- All other days: 5 tasks

RULES:
- WORK tasks: Mon-Fri 9:00-17:00 only, NO weekends
- PERSONAL tasks: Any day
- ASPIRATIONAL tasks: Any day
- Rollover tasks (isRollover: true) go early in the week

Use these exact dates: ${weekDates.join(", ")}

Respond with JSON only:
{
  "days": [
    {
      "date": "YYYY-MM-DD",
      "tasks": [{"task_id": "<id>", "slot_time": "HH:MM", "type": "<type>"}],
      "focus_area": "Work|Personal|Aspirational"
    }
  ],
  "summary": "<one sentence weekly overview>"
}`;

    const userPrompt = `Context:
${JSON.stringify(context, null, 2)}

Generate a 7-day weekly plan.${rolloverTaskIds.length > 0 ? ` Prioritize ${rolloverTaskIds.length} rollover task(s) early in the week!` : ""}`;

    try {
        const planContent = await ai.generateJSON<WeeklyPlanResponse>(systemPrompt, userPrompt, {
            maxTokens: 4096,
        });

        // Add rollover count
        planContent.rollover_count = rolloverTaskIds.length;

        // Save the weekly plan
        const plan = await prisma.plan.create({
            data: {
                type: "weekly",
                date: new Date(),
                content: JSON.stringify(planContent),
                userId,
            },
        });

        return NextResponse.json({
            plan,
            content: planContent,
            rolloverCount: rolloverTaskIds.length,
        });
    } catch (error) {
        console.error("Weekly plan generation error:", error);
        return NextResponse.json({
            error: "Failed to generate weekly plan",
            details: error instanceof Error ? error.message : "Unknown error",
        }, { status: 500 });
    }
}

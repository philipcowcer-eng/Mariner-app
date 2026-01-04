import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ai } from "@/lib/ai-provider";
import { auth } from "@/lib/auth";

interface PlanTask {
    task_id: string;
    slot_time: string;
    justification: string;
}

interface PlanResponse {
    top_5?: PlanTask[];
    top_3?: PlanTask[];
    message: string;
}

export async function POST() {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch user data including weekly plan and yesterday's daily plan
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            goals: true,
            tasks: {
                where: { status: "pending" },
                orderBy: { deadline: "asc" },
            },
            plans: {
                orderBy: { date: "desc" },
                take: 10,
            },
        },
    });

    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get yesterday's date for rollover check
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    const yesterdayEnd = new Date(yesterday);
    yesterdayEnd.setHours(23, 59, 59, 999);

    // Find yesterday's daily plan
    const yesterdayPlan = user.plans.find(
        (p) => p.type === "daily" &&
            new Date(p.date) >= yesterday &&
            new Date(p.date) <= yesterdayEnd
    );

    // Find the latest weekly plan
    const weeklyPlan = user.plans.find((p) => p.type === "weekly");

    // Get rollover tasks from yesterday's plan
    let rolloverTaskIds: string[] = [];
    if (yesterdayPlan) {
        const yesterdayContent = JSON.parse(yesterdayPlan.content);
        const yesterdayTaskIds = yesterdayContent.top_5?.map((t: { task_id: string }) => t.task_id) || [];
        const stillPendingTasks = user.tasks.filter((t) => yesterdayTaskIds.includes(t.id));
        rolloverTaskIds = stillPendingTasks.map((t) => t.id);
    }

    // Get today's tasks from weekly plan if available
    let weeklyTaskIds: string[] = [];
    if (weeklyPlan) {
        const weeklyContent = JSON.parse(weeklyPlan.content);
        const today = new Date().toISOString().split("T")[0];
        const todayPlan = weeklyContent.days?.find((d: { date: string }) => d.date === today);
        if (todayPlan?.tasks) {
            weeklyTaskIds = todayPlan.tasks.map((t: { task_id: string }) => t.task_id);
        }
    }

    // Build the prompt context
    const context = {
        user_bio: user.bio || "No bio provided",
        current_time: new Date().toISOString(),
        rollover_tasks: rolloverTaskIds.length,
        goals: user.goals.map((g) => ({
            id: g.id,
            title: g.title,
            type: g.type,
            progress: g.progress,
        })),
        tasks_backlog: user.tasks.map((t) => ({
            id: t.id,
            title: t.title,
            type: t.type,
            deadline: t.deadline?.toISOString() || null,
            description: t.description,
            priority: t.priority,
            isRollover: rolloverTaskIds.includes(t.id),
            isFromWeeklyPlan: weeklyTaskIds.includes(t.id),
        })),
    };

    // Determine if today is a weekday
    const today = new Date();
    const dayOfWeek = today.getDay();
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
    const isSunday = dayOfWeek === 0;
    const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dayOfWeek];
    const taskCount = isSunday ? 3 : 5;

    const systemPrompt = `You are a high-performance life coach. Generate a daily plan.

TODAY: ${dayName} (${isWeekday ? "Weekday" : "Weekend"})
TASK COUNT: ${taskCount} tasks

SCHEDULING RULES:
- WORK tasks: 9:00-17:00, Monday-Friday ONLY
- PERSONAL tasks: Flexible timing
- ASPIRATIONAL tasks: Any day

${isSunday ? `SUNDAY RULES: Generate exactly 3 tasks: 1 Personal + 1 Aspirational + 1 wildcard. NO Work tasks.` : ""}

PRIORITY ORDER:
1. Rollover tasks (isRollover: true)
2. Hard deadlines
3. Weekly plan tasks (isFromWeeklyPlan: true)
4. High priority tasks

Respond with JSON only:
{
  "top_${taskCount}": [
    {"task_id": "<id>", "slot_time": "HH:MM", "justification": "<brief reason>"}
  ],
  "message": "<short motivational message>"
}`;

    const userPrompt = `User context:
${JSON.stringify(context, null, 2)}

Generate ${taskCount} tasks for today.${rolloverTaskIds.length > 0 ? ` Prioritize ${rolloverTaskIds.length} rollover task(s)!` : ""}`;

    try {
        const planContent = await ai.generateJSON<PlanResponse>(systemPrompt, userPrompt);

        // Normalize the response (handle both top_5 and top_3)
        const normalizedContent = {
            top_5: planContent.top_5 || planContent.top_3 || [],
            message: planContent.message,
            rolloverCount: rolloverTaskIds.length,
        };

        // Save the plan
        const plan = await prisma.plan.create({
            data: {
                type: "daily",
                date: new Date(),
                content: JSON.stringify(normalizedContent),
                userId,
            },
        });

        return NextResponse.json({
            plan,
            content: normalizedContent,
            rolloverCount: rolloverTaskIds.length,
        });
    } catch (error) {
        console.error("Plan generation error:", error);
        return NextResponse.json({
            error: "Failed to generate plan",
            details: error instanceof Error ? error.message : "Unknown error",
        }, { status: 500 });
    }
}

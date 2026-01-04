import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ai, ChatMessage as AIChatMessage } from "@/lib/ai-provider";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { auth } from "@/lib/auth";

interface ChatMessage {
    role: "user" | "assistant";
    content: string;
}

interface TaskPlan {
    title: string;
    deadline: string; // ISO date
}

interface ChatIntent {
    intent_type: "task" | "goal" | "chat" | "clarify";
    // For single task
    task_title?: string;
    task_type?: "Work" | "Personal" | "Aspirational";
    priority?: "high" | "medium" | "low";
    // For goal with plan
    goal_title?: string;
    goal_type?: "Work" | "Personal" | "Aspirational";
    is_recurring?: boolean;
    tasks?: TaskPlan[];
    summary?: string;
    // For clarification (multi-step or unclear tasks)
    clarify_message?: string;
    suggested_subtasks?: string[];
    needs_more_info?: boolean;
}

// Get current date for AI context
function getCurrentDateContext(): string {
    const now = new Date();
    return `Today is ${now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`;
}

// Use AI to detect intent: single task, goal with plan, or regular chat
async function detectChatIntent(message: string): Promise<ChatIntent> {
    const lowerMessage = message.toLowerCase();

    // Keywords that suggest goals/plans vs single tasks
    const goalKeywords = ["want to", "goal", "this year", "this month", "every week", "every month", "once a", "regularly", "habit", "plan to", "achieve", "by the end of", "learn", "start", "begin"];
    const taskKeywords = ["add", "create", "remind", "need to", "todo", "task", "schedule", "don't forget", "make sure", "gotta", "have to"];

    const hasGoalKeyword = goalKeywords.some(kw => lowerMessage.includes(kw));
    const hasTaskKeyword = taskKeywords.some(kw => lowerMessage.includes(kw));

    // If no relevant keywords and short message, it's probably chat
    if (!hasGoalKeyword && !hasTaskKeyword && message.length < 15) {
        return { intent_type: "chat" };
    }

    const systemPrompt = `You are an intent detector for a task/goal management app. Analyze the user's message and determine if they want to:
1. Add a SINGLE TASK (one-time action)
2. Create a GOAL with a PLAN (recurring or multi-step tasks over time)
3. CLARIFY a complex task (the task seems multi-step or needs more detail)
4. Just CHAT (ask questions, get advice, etc.)

${getCurrentDateContext()}

RESPOND WITH JSON ONLY:
{
  "intent_type": "task" | "goal" | "chat" | "clarify",
  
  // For single task (intent_type = "task"):
  "task_title": "cleaned task description",
  "task_type": "Work" | "Personal" | "Aspirational",
  "priority": "high" | "medium" | "low",
  
  // For goal with plan (intent_type = "goal"):
  "goal_title": "the overall goal",
  "goal_type": "Work" | "Personal" | "Aspirational", 
  "is_recurring": true/false,
  "tasks": [
    {"title": "Specific task 1", "deadline": "2025-01-15"},
    {"title": "Specific task 2", "deadline": "2025-02-15"}
  ],
  "summary": "Brief explanation of the plan",

  // For clarification needed (intent_type = "clarify"):
  "clarify_message": "Friendly question asking for more details",
  "suggested_subtasks": ["Possible step 1", "Possible step 2", "Possible step 3"],
  "needs_more_info": true
}

EXAMPLES:

"remind me to call mom" →
{"intent_type": "task", "task_title": "Call mom", "task_type": "Personal", "priority": "medium"}

"buy a new car" →
{"intent_type": "clarify", "clarify_message": "Buying a car is a big project! Would you like me to break it into steps?", "suggested_subtasks": ["Research car models and features", "Set a budget", "Check financing options", "Visit dealerships for test drives", "Negotiate and make purchase"], "needs_more_info": true}

"plan my vacation to Japan" →
{"intent_type": "clarify", "clarify_message": "Sounds exciting! To help plan your Japan trip, I have a few questions:", "suggested_subtasks": ["Book flights", "Reserve accommodations", "Plan daily activities", "Get travel insurance", "Exchange currency"], "needs_more_info": true}

"I want to take my wife to dinner once a month this year" →
{"intent_type": "goal", "goal_title": "Monthly date nights with wife", "goal_type": "Personal", "is_recurring": true, "tasks": [
  {"title": "Plan January dinner date", "deadline": "2025-01-15"},
  {"title": "Plan February dinner date", "deadline": "2025-02-15"},
  {"title": "Plan March dinner date", "deadline": "2025-03-15"},
  {"title": "Plan April dinner date", "deadline": "2025-04-15"},
  {"title": "Plan May dinner date", "deadline": "2025-05-15"},
  {"title": "Plan June dinner date", "deadline": "2025-06-15"},
  {"title": "Plan July dinner date", "deadline": "2025-07-15"},
  {"title": "Plan August dinner date", "deadline": "2025-08-15"},
  {"title": "Plan September dinner date", "deadline": "2025-09-15"},
  {"title": "Plan October dinner date", "deadline": "2025-10-15"},
  {"title": "Plan November dinner date", "deadline": "2025-11-15"},
  {"title": "Plan December dinner date", "deadline": "2025-12-15"}
], "summary": "12 monthly dinner dates planned throughout 2025"}

"I want to go to the gym 2 times per week this year" →
{"intent_type": "goal", "goal_title": "Gym 2x per week in 2025", "goal_type": "Aspirational", "is_recurring": true, "tasks": [
  {"title": "Gym session #1", "deadline": "2025-01-01"},
  {"title": "Gym session #2", "deadline": "2025-01-04"},
  {"title": "Gym session #3", "deadline": "2025-01-08"},
  {"title": "Gym session #4", "deadline": "2025-01-11"},
  ...continue for all 104 sessions (2 per week x 52 weeks)
], "summary": "104 gym sessions = 2x per week for 52 weeks"}

"how's my week looking?" →
{"intent_type": "chat"}

RULES:
- Use "clarify" when: task seems complex, involves many steps, is vague, or would benefit from breakdown
- FREQUENCY MATH IS CRITICAL:
  - "X times per week for a year" = X × 52 tasks
  - "X times per month for a year" = X × 12 tasks  
  - "X times per week for N months" = X × 4 × N tasks
- Space tasks evenly: 2x/week = every 3-4 days apart
- Use specific dates in ISO format (YYYY-MM-DD)
- Task titles should be actionable and specific
- For goals, create all necessary tasks to achieve it`;

    try {
        const result = await ai.generateJSON<ChatIntent>(systemPrompt, message, { maxTokens: 4096 });
        return result;
    } catch (error) {
        console.error("Intent detection error:", error);
        return { intent_type: "chat" };
    }
}

export async function POST(request: NextRequest) {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limit AI calls (20/min per user)
    const rateLimitResult = rateLimit(`chat:${userId}`, RATE_LIMITS.ai);

    if (!rateLimitResult.success) {
        return NextResponse.json(
            { error: "Too many requests. Please slow down." },
            {
                status: 429,
                headers: {
                    "X-RateLimit-Limit": String(rateLimitResult.limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": String(rateLimitResult.resetTime),
                },
            }
        );
    }

    const body = await request.json();
    const { message, history } = body as { message: string; history: ChatMessage[] };

    if (!message) {
        return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    // Fetch user context
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            goals: true,
            tasks: {
                where: { status: "pending" },
                orderBy: { deadline: "asc" },
                take: 20,
            },
            plans: {
                where: { type: "daily" },
                orderBy: { date: "desc" },
                take: 1,
            },
        },
    });

    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Detect intent: task, goal, or chat
    const intent = await detectChatIntent(message);

    // Handle single task creation
    if (intent.intent_type === "task" && intent.task_title) {
        const newTask = await prisma.task.create({
            data: {
                title: intent.task_title,
                type: intent.task_type || "Personal",
                status: "pending",
                priority: intent.priority || "medium",
                userId,
            },
        });

        return NextResponse.json({
            reply: `✅ **Task added!**\n\n"${newTask.title}" has been added to your ${newTask.type} tasks (${newTask.priority} priority).`,
            taskCreated: {
                id: newTask.id,
                title: newTask.title,
                type: newTask.type,
            },
        });
    }

    // Handle clarification / subtask suggestions
    if (intent.intent_type === "clarify" && intent.suggested_subtasks) {
        const subtaskList = intent.suggested_subtasks.map((s, i) => `${i + 1}. ${s}`).join("\n");

        let reply = `🤔 ${intent.clarify_message || "This seems like a multi-step task!"}\n\n`;
        reply += `**Suggested steps:**\n${subtaskList}\n\n`;
        reply += `What would you like to do?`;

        return NextResponse.json({
            reply,
            suggestedSubtasks: intent.suggested_subtasks,
            requiresSubtaskChoice: true,
        });
    }

    // Handle goal with plan - PREVIEW FIRST, don't create yet
    if (intent.intent_type === "goal" && intent.goal_title && intent.tasks && intent.tasks.length > 0) {
        // Check if this is a confirmation of a pending goal
        const { action, pendingGoal } = body as {
            action?: "confirm" | "cancel";
            pendingGoal?: { goal_title: string; goal_type: string; tasks: TaskPlan[] };
            message: string;
            history: ChatMessage[];
        };

        // If confirming, create the goal and tasks
        if (action === "confirm" && pendingGoal) {
            const newGoal = await prisma.goal.create({
                data: {
                    title: pendingGoal.goal_title,
                    type: pendingGoal.goal_type || "Personal",
                    progress: 0,
                    userId,
                },
            });

            const createdTasks = await Promise.all(
                pendingGoal.tasks.map((task) =>
                    prisma.task.create({
                        data: {
                            title: task.title,
                            type: pendingGoal.goal_type || "Personal",
                            status: "pending",
                            priority: "medium",
                            deadline: new Date(task.deadline),
                            goalId: newGoal.id,
                            userId,
                        },
                    })
                )
            );

            return NextResponse.json({
                reply: `🎉 **Goal Created: ${newGoal.title}**\n\n✅ ${createdTasks.length} tasks have been scheduled. Check your calendar to see them!`,
                goalCreated: {
                    id: newGoal.id,
                    title: newGoal.title,
                    type: newGoal.type,
                    taskCount: createdTasks.length,
                },
            });
        }

        // Return preview for approval
        const taskPreview = intent.tasks.slice(0, 5).map(t =>
            `• ${t.title} (${new Date(t.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" })})`
        ).join("\n");
        const remainingCount = intent.tasks.length - 5;

        let previewMessage = `🎯 **Goal Preview: ${intent.goal_title}**\n\n`;
        previewMessage += `📋 **${intent.tasks.length} tasks will be created:**\n${taskPreview}`;
        if (remainingCount > 0) {
            previewMessage += `\n...and ${remainingCount} more tasks`;
        }
        if (intent.summary) {
            previewMessage += `\n\n💡 *${intent.summary}*`;
        }
        previewMessage += `\n\n**Would you like me to create this plan?**`;

        return NextResponse.json({
            reply: previewMessage,
            pendingGoal: {
                goal_title: intent.goal_title,
                goal_type: intent.goal_type || "Personal",
                is_recurring: intent.is_recurring,
                tasks: intent.tasks,
                summary: intent.summary,
            },
            requiresConfirmation: true,
        });
    }

    // Regular chat - build lightweight context
    const goalTitles = user.goals.slice(0, 5).map((g: { title: string }) => g.title).join(", ");
    const taskTitles = user.tasks.slice(0, 5).map((t: { title: string }) => t.title).join(", ");

    const systemPrompt = `You are Mariner, a concise life coach for ${user.name}.
Goals: ${goalTitles || "None"}
Tasks: ${taskTitles || "None"}

You can help users:
- Add single tasks (just describe what they need to do)
- Create goals with plans (describe a goal and you'll create scheduled tasks)
- Review their progress

Be brief, actionable, encouraging. Use markdown.`;

    // Convert history to Gemini format
    const aiMessages: AIChatMessage[] = [
        ...history.slice(-6).map((msg) => ({
            role: msg.role === "assistant" ? "model" as const : "user" as const,
            content: msg.content,
        })),
        { role: "user" as const, content: message },
    ];

    try {
        const response = await ai.chat(systemPrompt, aiMessages);

        return NextResponse.json({
            reply: response.content,
            tokenUsage: response.tokenUsage,
        });
    } catch (error) {
        console.error("Chat error:", error);
        return NextResponse.json({
            error: "Failed to generate response",
            details: error instanceof Error ? error.message : "Unknown error",
        }, { status: 500 });
    }
}

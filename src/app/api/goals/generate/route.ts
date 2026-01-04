import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "hf.co/brittlewis12/gemma-3-4b-it-GGUF:Q4_K_M";

interface GeneratedGoal {
    title: string;
    type: "Week" | "Month" | "Year";
    description: string;
    tasks: {
        title: string;
        type: "Personal" | "Work" | "Aspirational";
        priority: "low" | "medium" | "high";
    }[];
}

interface OllamaResponse {
    goals: GeneratedGoal[];
}

// POST - Generate goals and tasks from user bio
export async function POST() {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, bio: true },
    });

    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!user.bio || user.bio.trim().length < 10) {
        return NextResponse.json(
            { error: "Please provide a more detailed bio to generate goals" },
            { status: 400 }
        );
    }

    const prompt = `You are an AI life coach. Analyze the following user bio and identify their goals, aspirations, and areas they want to improve. For each goal, suggest 3-5 actionable tasks that will help them achieve it.

User Bio:
"${user.bio}"

User Name: ${user.name}

Rules:
1. Identify 2-5 meaningful goals from the bio
2. Assign realistic timeframes: "Week" for quick wins, "Month" for medium goals, "Year" for long-term aspirations
3. Create 3-5 specific, actionable tasks for each goal
4. Task types should be "Personal", "Work", or "Aspirational" based on the nature
5. Priorities: "high" for urgent/impactful, "medium" for important, "low" for nice-to-haves

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "goals": [
    {
      "title": "Short goal title",
      "type": "Week|Month|Year",
      "description": "Brief description of the goal",
      "tasks": [
        { "title": "Specific task description", "type": "Personal|Work|Aspirational", "priority": "medium" }
      ]
    }
  ]
}`;

    try {
        // Try Ollama first
        const ollamaResponse = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                model: OLLAMA_MODEL,
                prompt,
                stream: false,
                format: "json",
            }),
        });

        let parsedGoals: OllamaResponse;

        if (ollamaResponse.ok) {
            const data = await ollamaResponse.json();
            const responseText = data.response;

            try {
                parsedGoals = JSON.parse(responseText);
            } catch {
                console.error("Failed to parse Ollama response:", responseText);
                parsedGoals = generateFallbackGoals(user.bio);
            }
        } else {
            console.warn("Ollama not available, using fallback");
            parsedGoals = generateFallbackGoals(user.bio);
        }

        // Validate and sanitize the response
        if (!parsedGoals.goals || !Array.isArray(parsedGoals.goals)) {
            parsedGoals = generateFallbackGoals(user.bio);
        }

        // Create goals and tasks in database
        const createdGoals = [];
        let totalTasks = 0;

        for (const goal of parsedGoals.goals) {
            // Validate goal type
            const validTypes = ["Week", "Month", "Year"];
            const goalType = validTypes.includes(goal.type) ? goal.type : "Month";

            // Calculate target date based on type
            const now = new Date();
            let targetDate: Date;
            switch (goalType) {
                case "Week":
                    targetDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
                    break;
                case "Month":
                    targetDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
                    break;
                case "Year":
                    targetDate = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
                    break;
                default:
                    targetDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
            }

            // Create the goal
            const createdGoal = await prisma.goal.create({
                data: {
                    title: goal.title.slice(0, 100),
                    type: goalType,
                    description: goal.description?.slice(0, 500) || null,
                    targetDate,
                    progress: 0,
                    userId,
                },
            });

            createdGoals.push(createdGoal);

            // Create tasks for this goal
            if (goal.tasks && Array.isArray(goal.tasks)) {
                for (const task of goal.tasks.slice(0, 5)) {
                    const validTaskTypes = ["Personal", "Work", "Aspirational"];
                    const taskType = validTaskTypes.includes(task.type) ? task.type : "Personal";

                    const validPriorities = ["low", "medium", "high"];
                    const priority = validPriorities.includes(task.priority) ? task.priority : "medium";

                    await prisma.task.create({
                        data: {
                            title: task.title.slice(0, 200),
                            type: taskType,
                            priority,
                            status: "pending",
                            userId,
                            goalId: createdGoal.id,
                        },
                    });
                    totalTasks++;
                }
            }
        }

        return NextResponse.json({
            success: true,
            message: `Created ${createdGoals.length} goals with ${totalTasks} tasks`,
            goals: createdGoals,
            totalTasks,
        });
    } catch (error) {
        console.error("Failed to generate goals:", error);
        return NextResponse.json(
            { error: "Failed to generate goals. Please try again." },
            { status: 500 }
        );
    }
}

// Fallback goal generation when Ollama is unavailable
function generateFallbackGoals(bio: string): OllamaResponse {
    const goals: GeneratedGoal[] = [];

    // Simple keyword matching for common goals
    const bioLower = bio.toLowerCase();

    if (bioLower.includes("health") || bioLower.includes("fit") || bioLower.includes("exercise") || bioLower.includes("gym")) {
        goals.push({
            title: "Improve Physical Health",
            type: "Month",
            description: "Focus on building healthy habits and improving fitness",
            tasks: [
                { title: "Schedule 3 workout sessions this week", type: "Personal", priority: "high" },
                { title: "Plan healthy meals for the week", type: "Personal", priority: "medium" },
                { title: "Track daily water intake", type: "Personal", priority: "low" },
            ],
        });
    }

    if (bioLower.includes("read") || bioLower.includes("book") || bioLower.includes("learn")) {
        goals.push({
            title: "Expand Knowledge Through Reading",
            type: "Year",
            description: "Develop a consistent reading habit",
            tasks: [
                { title: "Set aside 30 minutes daily for reading", type: "Personal", priority: "medium" },
                { title: "Create a reading list of 12 books", type: "Personal", priority: "low" },
                { title: "Join a book club or reading community", type: "Personal", priority: "low" },
            ],
        });
    }

    if (bioLower.includes("code") || bioLower.includes("programming") || bioLower.includes("developer") || bioLower.includes("software")) {
        goals.push({
            title: "Advance Programming Skills",
            type: "Month",
            description: "Improve coding abilities and learn new technologies",
            tasks: [
                { title: "Complete an online coding course", type: "Aspirational", priority: "high" },
                { title: "Build a personal project", type: "Aspirational", priority: "medium" },
                { title: "Contribute to an open source project", type: "Aspirational", priority: "low" },
            ],
        });
    }

    if (bioLower.includes("career") || bioLower.includes("job") || bioLower.includes("promotion") || bioLower.includes("work")) {
        goals.push({
            title: "Advance Career Goals",
            type: "Year",
            description: "Progress in professional development",
            tasks: [
                { title: "Update resume and LinkedIn profile", type: "Work", priority: "high" },
                { title: "Schedule networking coffee chats", type: "Work", priority: "medium" },
                { title: "Identify skills gaps and training opportunities", type: "Work", priority: "medium" },
            ],
        });
    }

    // Default goal if nothing specific matched
    if (goals.length === 0) {
        goals.push({
            title: "Personal Growth Journey",
            type: "Month",
            description: "Focus on self-improvement and achieving personal goals",
            tasks: [
                { title: "Define 3 specific goals for this month", type: "Personal", priority: "high" },
                { title: "Create a daily routine that supports your goals", type: "Personal", priority: "medium" },
                { title: "Reflect on progress weekly", type: "Personal", priority: "medium" },
            ],
        });
    }

    return { goals };
}

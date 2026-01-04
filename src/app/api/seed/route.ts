import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";

// Seed data from the planning phase
const seedData = {
    user: {
        name: "Philip",
        bio: "Tech professional in wireless. Family-focused. Aspiring to launch a digital product and improve fitness.",
        email: "philip@mariner.local",
        phone: "+1-555-0100"
    },
    goals: [
        {
            title: "Launch Digital Product (Plugin)",
            type: "Year",
            targetDate: "2026-05-01",
            description: "Ship a plugin for a larger ecosystem. High rate of success priority.",
            progress: 0
        },
        {
            title: "Gym 3x/Week",
            type: "Week",
            targetDate: null,
            description: "Maintain consistent gym habit.",
            progress: 0
        },
        {
            title: "Monthly Date Night",
            type: "Month",
            targetDate: null,
            description: "Take wife out to dinner once a month.",
            progress: 0
        },
        {
            title: "Read 1 Biography/Quarter",
            type: "Year",
            targetDate: "2026-12-31",
            description: "Focus on biographies over fiction.",
            progress: 0
        },
        {
            title: "Family Vacation Before March",
            type: "Year",
            targetDate: "2026-03-01",
            description: "Even a short trip before wife goes back to work.",
            progress: 0
        }
    ],
    tasks: [
        {
            title: "Finalize weekly status template (Wireless)",
            type: "Work",
            deadline: "2025-12-31",
            description: "Template for wireless program status updates.",
            priority: "high"
        },
        {
            title: "Finish budgets in Clarity",
            type: "Work",
            deadline: "2025-12-31",
            priority: "high"
        },
        {
            title: "Schedule 6 Index Reduction interviews",
            type: "Work",
            deadline: "2025-12-31",
            priority: "medium"
        },
        {
            title: "Schedule SHI for Nuvance visit",
            type: "Work",
            deadline: "2025-12-31",
            priority: "medium"
        },
        {
            title: "Finalize 2026 budget (Wireless + Nuvance)",
            type: "Work",
            deadline: "2026-01-10",
            priority: "high"
        },
        {
            title: "Take kids to school",
            type: "Personal",
            description: "M/W/F routine",
            priority: "high"
        },
        {
            title: "Cook dinner (2-pan, pantry + twist)",
            type: "Personal",
            description: "Weekly cooking goal",
            priority: "medium"
        },
        {
            title: "Go to gym",
            type: "Aspirational",
            priority: "medium"
        },
        {
            title: "Plan family vacation",
            type: "Aspirational",
            deadline: "2026-01-15",
            priority: "medium"
        },
        {
            title: "Research plugin ecosystems (Figma, Notion, Shopify)",
            type: "Aspirational",
            priority: "low"
        },
        {
            title: "Set up useful Proxmox service",
            type: "Personal",
            priority: "low"
        }
    ]
};

export async function POST() {
    try {
        // Create or find user
        let user = await prisma.user.findUnique({
            where: { email: seedData.user.email }
        });

        if (!user) {
            user = await prisma.user.create({
                data: seedData.user
            });
        }

        // Create goals
        const goals: Record<string, string> = {};
        for (const goalData of seedData.goals) {
            const goal = await prisma.goal.create({
                data: {
                    title: goalData.title,
                    type: goalData.type,
                    targetDate: goalData.targetDate ? new Date(goalData.targetDate) : null,
                    description: goalData.description,
                    progress: goalData.progress,
                    userId: user.id
                }
            });
            goals[goalData.title] = goal.id;
        }

        // Create tasks
        for (const taskData of seedData.tasks) {
            // Link aspirational tasks to goals
            let goalId = null;
            if (taskData.type === "Aspirational") {
                if (taskData.title.includes("gym")) goalId = goals["Gym 3x/Week"];
                if (taskData.title.includes("vacation")) goalId = goals["Family Vacation Before March"];
                if (taskData.title.includes("plugin") || taskData.title.includes("Research")) goalId = goals["Launch Digital Product (Plugin)"];
            }

            await prisma.task.create({
                data: {
                    title: taskData.title,
                    type: taskData.type,
                    deadline: taskData.deadline ? new Date(taskData.deadline) : null,
                    description: taskData.description || null,
                    priority: taskData.priority || "medium",
                    userId: user.id,
                    goalId
                }
            });
        }

        // Set session cookie
        const cookieStore = await cookies();
        cookieStore.set("userId", user.id, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 30,
        });

        return NextResponse.json({
            success: true,
            message: "Seed data loaded successfully",
            userId: user.id
        });
    } catch (error) {
        console.error("Seed error:", error);
        return NextResponse.json({ error: "Failed to seed data" }, { status: 500 });
    }
}

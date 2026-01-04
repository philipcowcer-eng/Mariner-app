import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

interface ShareRequest {
    recipient: string;
    method: "sms" | "email";
    message?: string;
}

// Simulated notification log storage (in-memory for PoC)
const notificationLog: Array<{
    id: string;
    timestamp: string;
    userId: string;
    recipient: string;
    method: string;
    content: string;
}> = [];

export async function POST(request: NextRequest) {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: ShareRequest = await request.json();
    const { recipient, method, message } = body;

    if (!recipient || !method) {
        return NextResponse.json({ error: "Recipient and method are required" }, { status: 400 });
    }

    // Fetch user and today's plan
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            tasks: {
                where: { status: "pending" },
                orderBy: { deadline: "asc" },
                take: 5,
            },
            plans: {
                orderBy: { date: "desc" },
                take: 1,
            },
        },
    });

    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Build share content
    const todaysPlan = user.plans[0];
    const planContent = todaysPlan ? JSON.parse(todaysPlan.content) : null;

    let shareText = `📋 ${user.name}'s Top 5 for Today:\n\n`;

    if (planContent?.top_5) {
        planContent.top_5.forEach((item: { task_id: string }, index: number) => {
            const task = user.tasks.find((t) => t.id === item.task_id);
            if (task) {
                shareText += `${index + 1}. ${task.title} (${task.type})\n`;
            }
        });
    } else {
        user.tasks.slice(0, 5).forEach((task, index) => {
            shareText += `${index + 1}. ${task.title} (${task.type})\n`;
        });
    }

    if (message) {
        shareText += `\n💬 Note: ${message}`;
    }

    shareText += `\n\n— Sent via Mariner`;

    // Log the "sent" notification
    const notification = {
        id: `notif_${Date.now()}`,
        timestamp: new Date().toISOString(),
        userId,
        recipient,
        method,
        content: shareText,
    };

    notificationLog.push(notification);

    // Keep only last 50 notifications
    if (notificationLog.length > 50) {
        notificationLog.shift();
    }

    return NextResponse.json({
        success: true,
        notification,
        message: `✅ ${method.toUpperCase()} sent to ${recipient} (simulated)`,
    });
}

// GET notification log
export async function GET() {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userNotifications = notificationLog.filter((n) => n.userId === userId);

    return NextResponse.json({ notifications: userNotifications });
}

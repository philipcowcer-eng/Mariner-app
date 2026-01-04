import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

export async function GET() {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    try {
        // Get or create notification preferences
        let prefs = await prisma.notificationPreference.findUnique({
            where: { userId },
        });

        if (!prefs) {
            // Create default preferences
            prefs = await prisma.notificationPreference.create({
                data: { userId },
            });
        }

        return NextResponse.json({ preferences: prefs });
    } catch (error) {
        console.error("Get notification preferences error:", error);
        return NextResponse.json({ error: "Failed to get preferences" }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    try {
        const body = await request.json();
        const {
            emailEnabled,
            dailyEmailTime,
            smsEnabled,
            dailySummary,
            deadlineReminders,
            weeklySummary,
        } = body;

        // Upsert notification preferences
        const prefs = await prisma.notificationPreference.upsert({
            where: { userId },
            update: {
                emailEnabled: emailEnabled ?? true,
                dailyEmailTime: dailyEmailTime ?? "07:00",
                smsEnabled: smsEnabled ?? false,
                dailySummary: dailySummary ?? true,
                deadlineReminders: deadlineReminders ?? true,
                weeklySummary: weeklySummary ?? false,
            },
            create: {
                userId,
                emailEnabled: emailEnabled ?? true,
                dailyEmailTime: dailyEmailTime ?? "07:00",
                smsEnabled: smsEnabled ?? false,
                dailySummary: dailySummary ?? true,
                deadlineReminders: deadlineReminders ?? true,
                weeklySummary: weeklySummary ?? false,
            },
        });

        return NextResponse.json({ preferences: prefs, success: true });
    } catch (error) {
        console.error("Save notification preferences error:", error);
        return NextResponse.json({ error: `Failed to save preferences: ${error}` }, { status: 500 });
    }
}

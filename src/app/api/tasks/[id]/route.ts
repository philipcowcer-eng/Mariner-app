import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-utils";

// GET single task
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;
    const { id } = await params;

    const task = await prisma.task.findFirst({
        where: { id, userId },
        include: { goal: true },
    });

    if (!task) {
        return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    return NextResponse.json({ task });
}

// PATCH update task
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;
    const { id } = await params;

    try {
        const body = await request.json();
        const { title, status, priority, deadline, goalId } = body;

        // Build update object with only allowed fields
        const updateData: Record<string, unknown> = {};
        if (title !== undefined) updateData.title = title;
        if (status !== undefined) updateData.status = status;
        if (priority !== undefined) updateData.priority = priority;
        if (goalId !== undefined) updateData.goalId = goalId;

        // Handle Date parsing
        if (deadline !== undefined) {
            updateData.deadline = deadline ? new Date(deadline) : null;
        }

        const task = await prisma.task.updateMany({
            where: { id, userId },
            data: updateData,
        });

        if (task.count === 0) {
            return NextResponse.json({ error: "Task not found" }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to update task:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// DELETE task
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;
    const { id } = await params;

    await prisma.task.deleteMany({
        where: { id, userId },
    });

    return NextResponse.json({ success: true });
}

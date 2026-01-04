"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import SwipeableTask from "@/components/SwipeableTask";

interface Goal {
    id: string;
    title: string;
    type: string;
    progress: number;
    targetDate: string | null;
    description: string | null;
}

interface Task {
    id: string;
    title: string;
    type: string;
    status: string;
    deadline: string | null;
    description: string | null;
}

interface GoalDetailClientProps {
    goal: Goal;
    tasks: Task[];
}

export default function GoalDetailClient({ goal, tasks }: GoalDetailClientProps) {
    const router = useRouter();

    const handleTaskAction = async (taskId: string, action: "complete" | "push" | "cancel") => {
        const status = action === "complete" ? "done" : action === "cancel" ? "dropped" : "pending";

        try {
            await fetch(`/api/tasks/${taskId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
            });
            router.refresh();
        } catch (error) {
            console.error("Failed to update task:", error);
        }
    };

    const pendingTasks = tasks.filter((t) => t.status === "pending");
    const completedTasks = tasks.filter((t) => t.status === "done");

    const getTypeColor = (type: string) => {
        switch (type.toLowerCase()) {
            case "day": return "bg-blue-100 text-blue-800";
            case "week": return "bg-green-100 text-green-800";
            case "month": return "bg-purple-100 text-purple-800";
            case "year": return "bg-amber-100 text-amber-800";
            default: return "bg-gray-100 text-gray-800";
        }
    };

    const getProgressColor = (progress: number) => {
        if (progress >= 75) return "bg-green-500";
        if (progress >= 50) return "bg-yellow-500";
        if (progress >= 25) return "bg-orange-500";
        return "bg-red-400";
    };

    return (
        <div className="min-h-screen p-6 max-w-4xl mx-auto">
            {/* Header */}
            <header className="mb-6">
                <Link href="/goals" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                    ← Back to Goals
                </Link>
            </header>

            {/* Goal Card */}
            <div className="card p-6 mb-8">
                <div className="flex items-center gap-3 mb-4">
                    <span className={`text-xs font-medium px-2 py-1 rounded-full ${getTypeColor(goal.type)}`}>
                        {goal.type} Goal
                    </span>
                    {goal.targetDate && (
                        <span className="text-sm text-[var(--color-text-muted)]">
                            Target: {new Date(goal.targetDate).toLocaleDateString()}
                        </span>
                    )}
                </div>

                <h1 className="font-display text-2xl font-bold mb-2">{goal.title}</h1>

                {goal.description && (
                    <p className="text-[var(--color-text-muted)] mb-4">{goal.description}</p>
                )}

                {/* Progress */}
                <div className="flex items-center gap-4">
                    <div className="flex-1 h-3 bg-[var(--color-elevated)] rounded-full overflow-hidden">
                        <div
                            className={`h-full ${getProgressColor(goal.progress)} transition-all`}
                            style={{ width: `${goal.progress}%` }}
                        />
                    </div>
                    <span className="text-lg font-bold">{goal.progress}%</span>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 mt-6">
                    <div className="text-center">
                        <div className="text-2xl font-bold text-[var(--color-primary)]">{tasks.length}</div>
                        <div className="text-xs text-[var(--color-text-muted)]">Total Tasks</div>
                    </div>
                    <div className="text-center">
                        <div className="text-2xl font-bold text-amber-500">{pendingTasks.length}</div>
                        <div className="text-xs text-[var(--color-text-muted)]">Pending</div>
                    </div>
                    <div className="text-center">
                        <div className="text-2xl font-bold text-green-500">{completedTasks.length}</div>
                        <div className="text-xs text-[var(--color-text-muted)]">Completed</div>
                    </div>
                </div>
            </div>

            {/* Pending Tasks */}
            <section className="mb-8">
                <h2 className="font-display text-lg font-semibold mb-4">
                    Pending Tasks ({pendingTasks.length})
                </h2>
                <div className="space-y-2">
                    {pendingTasks.map((task) => (
                        <SwipeableTask
                            key={task.id}
                            taskId={task.id}
                            title={task.title}
                            type={task.type}
                            deadline={task.deadline}
                            onComplete={(id) => handleTaskAction(id, "complete")}
                            onBlocked={(id) => handleTaskAction(id, "push")}
                            onReschedule={(id) => handleTaskAction(id, "push")}
                            onCancel={(id) => handleTaskAction(id, "cancel")}
                        />
                    ))}
                    {pendingTasks.length === 0 && (
                        <p className="text-center text-[var(--color-text-muted)] py-8">
                            No pending tasks. Great progress! 🎉
                        </p>
                    )}
                </div>
            </section>

            {/* Completed Tasks */}
            {completedTasks.length > 0 && (
                <section>
                    <h2 className="font-display text-lg font-semibold mb-4 text-[var(--color-text-muted)]">
                        Completed ({completedTasks.length})
                    </h2>
                    <div className="space-y-2 opacity-60">
                        {completedTasks.map((task) => (
                            <div key={task.id} className="card p-4">
                                <div className="flex items-center gap-3">
                                    <span className="text-green-500">✅</span>
                                    <span className="line-through">{task.title}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

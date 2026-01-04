"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Task {
    id: string;
    title: string;
    type: string;
    status: string;
}

interface ReviewClientProps {
    userName: string;
    tasks: Task[];
}

type TaskStatus = "done" | "blocked" | "later" | "cancel";

export default function ReviewClient({ userName, tasks }: ReviewClientProps) {
    const router = useRouter();
    const [taskStatuses, setTaskStatuses] = useState<Record<string, TaskStatus>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const updateTaskStatus = (taskId: string, status: TaskStatus) => {
        setTaskStatuses((prev) => ({ ...prev, [taskId]: status }));
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);

        try {
            // Update each task using the action endpoint for consistency
            await Promise.all(
                Object.entries(taskStatuses).map(([taskId, status]) => {
                    const action = status === "done" ? "complete"
                        : status === "blocked" ? "blocked"
                            : status === "later" ? "reschedule"
                                : "cancel";

                    return fetch(`/api/tasks/${taskId}/action`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action }),
                    });
                })
            );

            setSubmitted(true);
        } catch (error) {
            console.error("Failed to submit review:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const getTypeColor = (type: string) => {
        switch (type.toLowerCase()) {
            case "work": return "pill-work";
            case "personal": return "pill-personal";
            case "aspirational": return "pill-aspirational";
            default: return "pill-personal";
        }
    };

    const statusOptions: { value: TaskStatus; label: string; emoji: string; color: string }[] = [
        { value: "done", label: "Done", emoji: "✓", color: "green" },
        { value: "blocked", label: "Blocked", emoji: "⏸", color: "amber" },
        { value: "later", label: "Later", emoji: "↻", color: "blue" },
        { value: "cancel", label: "Cancel", emoji: "✕", color: "red" },
    ];

    const completedCount = Object.values(taskStatuses).filter((s) => s === "done").length;

    if (submitted) {
        return (
            <div className="min-h-screen flex items-center justify-center p-6">
                <div className="card p-8 max-w-md text-center animate-fade-up">
                    <div className="text-6xl mb-4">🎉</div>
                    <h1 className="font-display text-2xl font-bold mb-2">Great work today, {userName.split(" ")[0]}!</h1>
                    <p className="text-[var(--color-text-muted)] mb-6">
                        You completed {completedCount} of {tasks.length} tasks.
                        {completedCount === tasks.length && " Perfect score!"}
                    </p>
                    <div className="space-y-3">
                        <Link href="/dashboard" className="btn btn-primary w-full block text-center">
                            Back to Dashboard
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen p-6 max-w-2xl mx-auto">
            <div className="mb-8">
                <Link href="/dashboard" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                    ← Back to Dashboard
                </Link>
            </div>

            <header className="mb-8 text-center">
                <h1 className="font-display text-3xl font-bold mb-2">End of Day Review</h1>
                <p className="text-[var(--color-text-muted)]">
                    How did today go, {userName.split(" ")[0]}? Mark each task below.
                </p>
            </header>

            <div className="space-y-4 mb-8">
                {tasks.map((task, index) => (
                    <div
                        key={task.id}
                        className="card p-4 animate-fade-up"
                        style={{ animationDelay: `${index * 50}ms` }}
                    >
                        <div className="flex items-center justify-between mb-3">
                            <div>
                                <span className={`pill ${getTypeColor(task.type)}`}>{task.type}</span>
                                <h3 className="font-medium mt-1">{task.title}</h3>
                            </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                            {statusOptions.map((option) => {
                                const isSelected = taskStatuses[task.id] === option.value;
                                const baseColors = {
                                    green: isSelected
                                        ? "bg-green-100 border-2 border-green-500 text-green-700"
                                        : "bg-green-50 border-2 border-green-200 text-green-600 hover:border-green-400",
                                    amber: isSelected
                                        ? "bg-amber-100 border-2 border-amber-500 text-amber-700"
                                        : "bg-amber-50 border-2 border-amber-200 text-amber-600 hover:border-amber-400",
                                    blue: isSelected
                                        ? "bg-blue-100 border-2 border-blue-500 text-blue-700"
                                        : "bg-blue-50 border-2 border-blue-200 text-blue-600 hover:border-blue-400",
                                    red: isSelected
                                        ? "bg-red-100 border-2 border-red-500 text-red-700"
                                        : "bg-red-50 border-2 border-red-200 text-red-600 hover:border-red-400",
                                };
                                return (
                                    <button
                                        key={option.value}
                                        onClick={() => updateTaskStatus(task.id, option.value)}
                                        className={`p-2 rounded-lg text-sm font-medium transition-all ${baseColors[option.color as keyof typeof baseColors]}`}
                                    >
                                        <span className="block text-lg">{option.emoji}</span>
                                        <span className="block">{option.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

            {tasks.length === 0 && (
                <div className="card p-8 text-center">
                    <p className="text-[var(--color-text-muted)]">No tasks to review today.</p>
                </div>
            )}

            {tasks.length > 0 && (
                <div className="text-center">
                    <button
                        onClick={handleSubmit}
                        disabled={isSubmitting || Object.keys(taskStatuses).length === 0}
                        className="btn btn-primary text-lg px-8"
                    >
                        {isSubmitting ? "Saving..." : "Complete Review"}
                    </button>
                    <p className="text-sm text-[var(--color-text-muted)] mt-2">
                        {Object.keys(taskStatuses).length} of {tasks.length} tasks marked
                    </p>
                </div>
            )}
        </div>
    );
}

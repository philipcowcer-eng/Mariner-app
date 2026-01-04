"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Task {
    id: string;
    title: string;
    type: string;
    priority: string;
    deadline: string | null;
}

interface TaskPinModalProps {
    date: Date;
    availableTasks: Task[];
    onClose: () => void;
}

export default function TaskPinModal({ date, availableTasks, onClose }: TaskPinModalProps) {
    const router = useRouter();
    const [isPinning, setIsPinning] = useState<string | null>(null);

    const getTypeColor = (type: string) => {
        switch (type.toLowerCase()) {
            case "work": return "pill-work";
            case "personal": return "pill-personal";
            case "aspirational": return "pill-aspirational";
            default: return "pill-personal";
        }
    };

    const getPriorityColor = (priority: string) => {
        switch (priority.toLowerCase()) {
            case "high": return "text-red-500";
            case "medium": return "text-amber-500";
            case "low": return "text-green-500";
            default: return "text-[var(--color-text-muted)]";
        }
    };

    const handlePinTask = async (taskId: string) => {
        setIsPinning(taskId);
        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    deadline: date.toISOString().split("T")[0],
                }),
            });

            if (response.ok) {
                router.refresh();
                onClose();
            }
        } catch (error) {
            console.error("Failed to pin task:", error);
        } finally {
            setIsPinning(null);
        }
    };

    const formattedDate = date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
    });

    // Filter to unpinned tasks (no deadline) or show all
    const unpinnedTasks = availableTasks.filter(t => !t.deadline);
    const pinnedTasks = availableTasks.filter(t => t.deadline);

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
            <div
                className="card p-6 w-full max-w-md animate-fade-up max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-4">
                    <div>
                        <h2 className="font-display text-xl font-semibold">Pin Task to Date</h2>
                        <p className="text-sm text-[var(--color-text-muted)]">{formattedDate}</p>
                    </div>
                    <button onClick={onClose} className="text-2xl text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                        ×
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2">
                    {unpinnedTasks.length > 0 ? (
                        <>
                            <p className="text-sm font-medium text-[var(--color-text-muted)] mb-2">
                                📌 Select a task to pin to this date:
                            </p>
                            {unpinnedTasks.map((task) => (
                                <div
                                    key={task.id}
                                    className="card p-3 hover:bg-[var(--color-elevated)] cursor-pointer transition-colors"
                                    onClick={() => handlePinTask(task.id)}
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium truncate">{task.title}</span>
                                                <span className={`pill ${getTypeColor(task.type)}`}>{task.type}</span>
                                            </div>
                                            <div className="flex items-center gap-2 mt-1">
                                                <span className={`text-xs ${getPriorityColor(task.priority)}`}>
                                                    {task.priority} priority
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            disabled={isPinning === task.id}
                                            className="btn btn-primary text-sm py-1 px-3"
                                        >
                                            {isPinning === task.id ? "..." : "📌 Pin"}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </>
                    ) : (
                        <div className="text-center py-8">
                            <p className="text-4xl mb-3">📌</p>
                            <p className="text-[var(--color-text-muted)]">
                                No unpinned tasks available.
                            </p>
                            <p className="text-sm text-[var(--color-text-muted)] mt-2">
                                All your tasks already have deadlines.
                            </p>
                        </div>
                    )}

                    {pinnedTasks.length > 0 && unpinnedTasks.length > 0 && (
                        <details className="mt-4">
                            <summary className="text-sm text-[var(--color-text-muted)] cursor-pointer hover:text-[var(--color-text)]">
                                Show {pinnedTasks.length} already scheduled tasks...
                            </summary>
                            <div className="mt-2 space-y-2 opacity-60">
                                {pinnedTasks.map((task) => (
                                    <div key={task.id} className="card p-2 text-sm">
                                        <span className="truncate">{task.title}</span>
                                        <span className="text-xs text-[var(--color-text-muted)] ml-2">
                                            ({new Date(task.deadline!).toLocaleDateString()})
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </details>
                    )}
                </div>

                <div className="mt-4 pt-4 border-t border-[var(--color-border)]">
                    <button
                        onClick={onClose}
                        className="btn btn-secondary w-full"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}

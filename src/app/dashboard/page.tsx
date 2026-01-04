
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import TaskItem from "@/components/TaskItem";
import ProgressBar from "@/components/ProgressBar";
import TaskEditModal from "@/components/TaskEditModal";

interface Task {
    id: string;
    title: string;
    status: string;
    priority: string;
    deadline?: string | null;
}

export default function DashboardPage() {
    const router = useRouter();
    const [allTasks, setAllTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [newTaskTitle, setNewTaskTitle] = useState("");
    const [isAdding, setIsAdding] = useState(false);
    const [isRemixing, setIsRemixing] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);


    useEffect(() => {
        fetchTasks();
    }, []);

    const fetchTasks = async () => {
        try {
            const res = await fetch("/api/tasks");
            if (res.status === 401) {
                router.push("/login");
                return;
            }
            if (res.ok) {
                const data = await res.json();
                setAllTasks(data.tasks);
            }
        } catch (error) {
            console.error("Error fetching tasks:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;

        setIsAdding(true);
        try {
            const res = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: newTaskTitle,
                    priority: "medium",
                }),
            });

            if (res.ok) {
                setNewTaskTitle("");
                fetchTasks();
            }
        } catch (error) {
            console.error("Failed to add task:", error);
        } finally {
            setIsAdding(false);
        }
    };

    const handleTaskAction = async (id: string, action: "complete" | "blocked" | "reschedule" | "canceled") => {
        // Optimistic update
        if (action === "complete" || action === "canceled") {
            setAllTasks(prev => prev.map(t =>
                t.id === id ? { ...t, status: action === "complete" ? "done" : "canceled" } : t
            ));
        } else {
            // For blocked/reschedule, remove from today's view
            setAllTasks(prev => prev.filter(t => t.id !== id));
        }

        try {
            let updateData: Record<string, unknown> = {};

            switch (action) {
                case "complete":
                    updateData = { status: "done" };
                    break;
                case "canceled":
                    updateData = { status: "canceled" };
                    break;
                case "blocked":
                    // Push to tomorrow
                    const tomorrow = new Date();
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    updateData = { deadline: tomorrow.toISOString(), status: "pending" };
                    break;
                case "reschedule":
                    // Push to next week, lower priority
                    const nextWeek = new Date();
                    nextWeek.setDate(nextWeek.getDate() + 7);
                    updateData = {
                        deadline: nextWeek.toISOString(),
                        priority: "low",
                        status: "pending"
                    };
                    break;
            }

            await fetch(`/api/tasks/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updateData),
            });
        } catch (error) {
            console.error("Failed to update task:", error);
            fetchTasks();
        }
    };

    const handleEditTask = (id: string) => {
        const task = allTasks.find(t => t.id === id);
        if (task) {
            setEditingTask(task);
        }
    };

    const handleSaveEdit = async (id: string, updates: { title: string; priority: string; deadline: string | null }) => {
        try {
            const res = await fetch(`/api/tasks/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (res.ok) {
                // Update local state
                setAllTasks(prev => prev.map(t =>
                    t.id === id ? { ...t, ...updates } : t
                ));
                setEditingTask(null);
            }
        } catch (error) {
            console.error("Failed to save task:", error);
        }
    };

    const handleRemix = async () => {
        setIsRemixing(true);
        try {
            const res = await fetch("/api/tasks/remix", { method: "POST" });
            if (res.ok) {
                await fetchTasks();
            }
        } catch (error) {
            console.error("Remix failed:", error);
        } finally {
            setIsRemixing(false);
        }
    };

    // Sort: pending first, then done
    const sortedTasks = [...allTasks].sort((a, b) => {
        if (a.status === "pending" && (b.status === "done" || b.status === "canceled")) return -1;
        if ((a.status === "done" || a.status === "canceled") && b.status === "pending") return 1;
        return 0;
    });

    // For "Today's Plan", show max 5 tasks (pending first)
    const displayTasks = sortedTasks.slice(0, 5);
    const hasMore = allTasks.length > 5;

    const completedCount = allTasks.filter(t => t.status === "done" || t.status === "canceled").length;
    const totalCount = allTasks.length;
    const today = new Date().toLocaleDateString("en-US", { weekday: 'long', month: 'long', day: 'numeric' });

    return (
        <div className="max-w-4xl mx-auto p-4 md:p-8">
            {/* Header */}
            <header className="mb-8 flex items-start justify-between">
                <div>
                    <h1 className="text-3xl font-display font-bold text-[var(--color-text)] mb-2">Today's Plan</h1>
                    <p className="text-gray-500 text-lg">{today}</p>
                </div>
                <button
                    onClick={handleRemix}
                    disabled={isRemixing}
                    className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg font-medium hover:opacity-90 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                    <span className={isRemixing ? "animate-spin" : ""}>🎲</span>
                    {isRemixing ? "Remixing..." : "Remix"}
                </button>
            </header>

            {/* Progress */}
            <div className="mb-10 bg-[var(--color-bg)] p-6 rounded-2xl border border-[var(--color-border)] shadow-sm">
                <ProgressBar total={totalCount} completed={completedCount} />
            </div>

            {/* Quick Add */}
            <form onSubmit={handleAddTask} className="mb-8 relative">
                <input
                    type="text"
                    placeholder="Type a new task and press Enter..."
                    className="w-full text-lg px-6 py-4 rounded-xl border-2 border-transparent bg-white dark:bg-gray-800 shadow-sm focus:border-[var(--color-primary)] focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-gray-400"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    disabled={isAdding}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    {isAdding && <span className="text-sm text-gray-400 animate-pulse">Adding...</span>}
                    <div className="hidden md:flex items-center gap-1 text-xs text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                        <span>↵</span> <span>Enter</span>
                    </div>
                </div>
            </form>

            {/* Task List */}
            <div className="space-y-1">
                {loading ? (
                    <div className="space-y-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-20 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />
                        ))}
                    </div>
                ) : displayTasks.length === 0 ? (
                    <div className="text-center py-20 opacity-50">
                        <div className="text-6xl mb-4">📝</div>
                        <p className="text-xl font-medium">No tasks for today yet.</p>
                        <p className="text-sm mt-2">Add one above to get started!</p>
                    </div>
                ) : (
                    <>
                        {displayTasks.map(task => (
                            <TaskItem
                                key={task.id}
                                task={task}
                                onAction={handleTaskAction}
                                onEdit={handleEditTask}
                            />
                        ))}
                        {hasMore && (
                            <Link href="/planner" className="block text-center py-4 text-[var(--color-primary)] font-medium hover:underline">
                                View all {allTasks.length} tasks in Planner →
                            </Link>
                        )}
                    </>
                )}
            </div>

            {/* Edit Task Modal */}
            {editingTask && (
                <TaskEditModal
                    task={editingTask}
                    onSave={handleSaveEdit}
                    onClose={() => setEditingTask(null)}
                />
            )}
        </div>
    );
}


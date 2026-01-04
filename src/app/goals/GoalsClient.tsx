
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SwipeableTask from "@/components/SwipeableTask";
import TaskEditModal from "@/components/TaskEditModal";

interface Task {
    id: string;
    title: string;
    type: string;
    status: string;
    priority: string;
    deadline?: string | null;
}

interface Goal {
    id: string;
    title: string;
    type: string;
    progress: number;
    startDate: string | null;
    targetDate: string | null;
    description: string | null;
    taskCount: number;
    tasks: Task[];
}

interface GoalsClientProps {
    goals: Goal[];
}

export default function GoalsClient({ goals: initialGoals }: GoalsClientProps) {
    const router = useRouter();
    const [goals, setGoals] = useState(initialGoals);
    const [expandedGoal, setExpandedGoal] = useState<string | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newGoal, setNewGoal] = useState({
        title: "",
        type: "Week",
        description: "",
        startDate: "",
        targetDate: ""
    });
    const [isCreating, setIsCreating] = useState(false);

    // Task Management State
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [newTaskTitles, setNewTaskTitles] = useState<Record<string, string>>({});

    const handleCreateGoal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newGoal.title.trim()) return;

        setIsCreating(true);
        try {
            const res = await fetch("/api/goals", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newGoal),
            });

            if (res.ok) {
                const data = await res.json();
                setGoals(prev => [{ ...data.goal, taskCount: 0, tasks: [] }, ...prev]);
                setNewGoal({ title: "", type: "Week", description: "", startDate: "", targetDate: "" });
                setShowCreateModal(false);
            }
        } catch (error) {
            console.error("Failed to create goal:", error);
        } finally {
            setIsCreating(false);
        }
    };

    const handleCreateTask = async (goalId: string) => {
        const title = newTaskTitles[goalId]?.trim();
        if (!title) return;

        try {
            const res = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title,
                    type: "Personal", // Default, could be inferred from Goal type
                    goalId,
                    priority: "medium"
                }),
            });

            if (res.ok) {
                setNewTaskTitles(prev => ({ ...prev, [goalId]: "" }));
                router.refresh();
            }
        } catch (error) {
            console.error("Failed to create task:", error);
        }
    };

    const handleEditTask = async (taskId: string, updates: { title: string; priority: string; deadline: string | null }) => {
        try {
            const res = await fetch(`/api/tasks/${taskId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (res.ok) {
                router.refresh();
                setEditingTask(null);
            }
        } catch (error) {
            console.error("Failed to update task:", error);
        }
    };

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
            <header className="mb-8 flex items-center justify-between">
                <div>
                    <h1 className="font-display text-2xl font-bold">🎯 Goals</h1>
                    <p className="text-[var(--color-text-muted)]">
                        {goals.length} goals • Track your progress
                    </p>
                </div>
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
                >
                    + New Goal
                </button>
            </header>

            {/* Create Goal Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-xl">
                        <h2 className="text-xl font-bold mb-4">Create New Goal</h2>
                        <form onSubmit={handleCreateGoal} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Title</label>
                                <input
                                    type="text"
                                    placeholder="e.g., Learn Spanish"
                                    className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
                                    value={newGoal.title}
                                    onChange={(e) => setNewGoal({ ...newGoal, title: e.target.value })}
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Type</label>
                                <select
                                    className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
                                    value={newGoal.type}
                                    onChange={(e) => setNewGoal({ ...newGoal, type: e.target.value })}
                                >
                                    <option value="Day">Daily</option>
                                    <option value="Week">Weekly</option>
                                    <option value="Month">Monthly</option>
                                    <option value="Year">Yearly</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Start Date</label>
                                    <input
                                        type="date"
                                        className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
                                        value={newGoal.startDate}
                                        onChange={(e) => setNewGoal({ ...newGoal, startDate: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Target End Date</label>
                                    <input
                                        type="date"
                                        className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
                                        value={newGoal.targetDate}
                                        onChange={(e) => setNewGoal({ ...newGoal, targetDate: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Description (optional)</label>
                                <textarea
                                    placeholder="Why is this goal important?"
                                    className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 resize-none"
                                    rows={3}
                                    value={newGoal.description}
                                    onChange={(e) => setNewGoal({ ...newGoal, description: e.target.value })}
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="flex-1 px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreating || !newGoal.title.trim()}
                                    className="flex-1 px-4 py-3 rounded-lg bg-[var(--color-primary)] text-white font-medium disabled:opacity-50"
                                >
                                    {isCreating ? "Creating..." : "Create Goal"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Goals List */}
            <div className="space-y-4">
                {goals.map((goal) => (
                    <div key={goal.id} className="card overflow-hidden">
                        {/* Goal Header */}
                        <button
                            onClick={() => setExpandedGoal(expandedGoal === goal.id ? null : goal.id)}
                            className="w-full p-4 text-left hover:bg-[var(--color-elevated)] transition-colors"
                        >
                            <div className="flex items-center gap-3 mb-2">
                                <span className={`text-xs font-medium px-2 py-1 rounded-full ${getTypeColor(goal.type)}`}>
                                    {goal.type}
                                </span>
                                <h2 className="font-display text-lg font-semibold flex-1">{goal.title}</h2>
                                <span className="text-sm text-[var(--color-text-muted)]">
                                    {goal.taskCount} tasks
                                </span>
                                <span className="text-lg">
                                    {expandedGoal === goal.id ? "▼" : "▶"}
                                </span>
                            </div>

                            {/* Progress Bar */}
                            <div className="flex items-center gap-3">
                                <div className="flex-1 h-2 bg-[var(--color-elevated)] rounded-full overflow-hidden">
                                    <div
                                        className={`h-full ${getProgressColor(goal.progress)} transition-all`}
                                        style={{ width: `${goal.progress}%` }}
                                    />
                                </div>
                                <span className="text-sm font-medium">{goal.progress}%</span>
                            </div>
                        </button>

                        {/* Expanded Details */}
                        {expandedGoal === goal.id && (
                            <div className="border-t border-[var(--color-border)] p-4 bg-[var(--color-elevated)]">
                                {/* Goal Meta */}
                                <div className="mb-6 grid gap-4">
                                    {goal.description && (
                                        <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-gray-100 dark:border-gray-700">
                                            <p className="text-sm text-[var(--color-text-muted)]">{goal.description}</p>
                                        </div>
                                    )}

                                    <div className="flex items-center gap-6 text-sm">
                                        <div className="flex flex-col">
                                            <span className="text-[var(--color-text-muted)] text-xs uppercase tracking-wide font-bold">Start Date</span>
                                            <span className="font-medium">
                                                {goal.startDate ? new Date(goal.startDate).toLocaleDateString() : "Not set"}
                                            </span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-[var(--color-text-muted)] text-xs uppercase tracking-wide font-bold">Target Date</span>
                                            <span className="font-medium">
                                                {goal.targetDate ? new Date(goal.targetDate).toLocaleDateString() : "Not set"}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {goal.tasks.length > 0 ? (
                                    <div className="space-y-2">
                                        <p className="text-sm font-medium mb-3">Linked Tasks:</p>
                                        {goal.tasks.map((task) => (
                                            <SwipeableTask
                                                key={task.id}
                                                taskId={task.id}
                                                title={task.title}
                                                type={task.type}
                                                priority={task.priority}
                                                deadline={task.deadline}
                                                status={task.status}
                                                onComplete={(id) => handleTaskAction(id, "complete")}
                                                onBlocked={(id) => handleTaskAction(id, "push")}
                                                onReschedule={(id) => handleTaskAction(id, "push")}
                                                onCancel={(id) => handleTaskAction(id, "cancel")}
                                                onEdit={() => setEditingTask(task)}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-[var(--color-text-muted)] text-center py-4">
                                        No pending tasks linked to this goal.
                                    </p>
                                )}

                                {/* Create Task Input */}
                                <div className="mt-4">
                                    <div className="relative">
                                        <input
                                            type="text"
                                            placeholder="Add a task to this goal..."
                                            className="w-full px-4 py-3 pr-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] opacity-80 hover:opacity-100 focus:opacity-100 transition-all"
                                            value={newTaskTitles[goal.id] || ""}
                                            onChange={(e) => setNewTaskTitles(prev => ({ ...prev, [goal.id]: e.target.value }))}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                    handleCreateTask(goal.id);
                                                }
                                            }}
                                        />
                                        <button
                                            onClick={() => handleCreateTask(goal.id)}
                                            disabled={!newTaskTitles[goal.id]?.trim()}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-[var(--color-primary)] text-white rounded-md hover:opacity-90 disabled:opacity-50 disabled:bg-gray-400 transition-all"
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>

                                <Link
                                    href={`/goals/${goal.id}`}
                                    className="btn btn-secondary w-full mt-4 text-center block"
                                >
                                    View Goal Details →
                                </Link>
                            </div>
                        )}
                    </div>
                ))}

                {goals.length === 0 && (
                    <div className="card p-12 text-center">
                        <div className="text-6xl mb-4">🎯</div>
                        <h2 className="font-display text-xl font-semibold mb-2">No Goals Yet</h2>
                        <p className="text-[var(--color-text-muted)] mb-4">
                            Create your first goal to start tracking progress.
                        </p>
                        <button
                            onClick={() => setShowCreateModal(true)}
                            className="px-6 py-3 bg-[var(--color-primary)] text-white rounded-lg font-medium"
                        >
                            Create Your First Goal
                        </button>
                    </div>
                )}
            </div>

            {/* Edit Task Modal */}
            {editingTask && (
                <TaskEditModal
                    task={{
                        ...editingTask,
                        priority: editingTask.priority || "medium",
                        goalId: goals.find(g => g.tasks.some(t => t.id === editingTask.id))?.id
                    }}
                    onSave={handleEditTask}
                    onClose={() => setEditingTask(null)}
                />
            )}
        </div>
    );
}

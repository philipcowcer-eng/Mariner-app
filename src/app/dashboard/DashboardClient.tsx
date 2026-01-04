"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SwipeableTask from "@/components/SwipeableTask";
import TaskEditModal from "@/components/TaskEditModal";

interface Task {
    id: string;
    title: string;
    type: string;
    status: string;
    deadline: string | null;
    description: string | null;
    priority: string;
    goalId: string | null;
    goal?: { id: string; title: string } | null;
}

interface Goal {
    id: string;
    title: string;
    type: string;
    progress: number;
}

interface Plan {
    id: string;
    content: string;
    date: string;
}

interface User {
    id: string;
    name: string;
    email: string;
    bio: string | null;
}

interface WeeklyPlanDay {
    date: string;
    tasks: { task_id: string; slot_time: string; type: string }[];
    focus_area: string;
}

interface DashboardClientProps {
    user: User;
    tasks: Task[];
    completedTasks: Task[];
    goals: Goal[];
    todaysPlan: Plan | null;
    weeklyPlan: Plan | null;
    todayCompletedCount: number;
}

export default function DashboardClient({
    user,
    tasks,
    completedTasks,
    goals,
    todaysPlan,
    weeklyPlan,
    todayCompletedCount
}: DashboardClientProps) {
    const router = useRouter();
    const [isGenerating, setIsGenerating] = useState(false);
    const [showAddTask, setShowAddTask] = useState(false);
    const [newTask, setNewTask] = useState({ title: "", type: "Personal", description: "" });
    const [mounted, setMounted] = useState(false);
    const [showCelebration, setShowCelebration] = useState(false);
    const [showAllTasks, setShowAllTasks] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);

    // Hydration-safe date handling
    useEffect(() => {
        setMounted(true);
    }, []);

    // Show celebration when all tasks in the queue are completed
    // Use localStorage to persist across navigation
    useEffect(() => {
        if (!mounted || !todaysPlan) return;

        // Check if we already celebrated for this exact plan content
        const celebratedPlan = localStorage.getItem('celebratedPlanContent');
        if (celebratedPlan === todaysPlan.content) return;

        try {
            const parsedPlan = JSON.parse(todaysPlan.content);
            const queueTaskIds = (parsedPlan?.top_5 || []).map((t: { task_id: string }) => t.task_id);

            // Count how many queue tasks are NOT in the pending tasks list (meaning they're completed)
            const completedQueueTasks = queueTaskIds.filter(
                (taskId: string) => !tasks.some(t => t.id === taskId)
            );

            // Only celebrate if there are tasks in queue AND all are completed
            if (queueTaskIds.length > 0 && completedQueueTasks.length === queueTaskIds.length) {
                setShowCelebration(true);
                localStorage.setItem('celebratedPlanContent', todaysPlan.content);
            }
        } catch {
            // Ignore parse errors
        }
    }, [mounted, tasks, todaysPlan]);

    const getGreeting = () => {
        if (!mounted) return "";
        const hour = new Date().getHours();
        return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    };

    const getDateString = () => {
        if (!mounted) return "";
        return new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    };

    const getDayName = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString("en-US", { weekday: "short" });
    };

    const isSunday = () => {
        return new Date().getDay() === 0;
    };

    // Parse today's plan if exists
    const planContent = todaysPlan ? JSON.parse(todaysPlan.content) : null;
    const top5Tasks = planContent?.top_5 || [];

    // Parse weekly plan if exists
    const weeklyPlanContent = weeklyPlan ? JSON.parse(weeklyPlan.content) : null;
    const weeklyDays: WeeklyPlanDay[] = weeklyPlanContent?.days || [];

    const handleGeneratePlan = async () => {
        setIsGenerating(true);
        try {
            const response = await fetch("/api/plan/generate", {
                method: "POST",
            });
            if (response.ok) {
                router.refresh();
            }
        } catch (error) {
            console.error("Failed to generate plan:", error);
        } finally {
            setIsGenerating(false);
        }
    };

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const response = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newTask),
            });
            if (response.ok) {
                setNewTask({ title: "", type: "Personal", description: "" });
                setShowAddTask(false);
                router.refresh();
            }
        } catch (error) {
            console.error("Failed to add task:", error);
        }
    };

    const handleTaskAction = async (taskId: string, action: "complete" | "blocked" | "reschedule" | "cancel") => {
        try {
            await fetch(`/api/tasks/${taskId}/action`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            router.refresh();
        } catch (error) {
            console.error(`Failed to ${action} task:`, error);
        }
    };

    const handleLogout = async () => {
        await fetch("/api/auth", { method: "DELETE" });
        router.push("/login");
        router.refresh();
    };

    const getTypeColor = (type: string) => {
        switch (type.toLowerCase()) {
            case "work": return "pill-work";
            case "personal": return "pill-personal";
            case "aspirational": return "pill-aspirational";
            default: return "pill-personal";
        }
    };

    return (
        <div className="min-h-screen p-6 max-w-4xl mx-auto">
            {/* Header */}
            <header className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="font-display text-2xl font-bold">
                        {mounted ? `Good ${getGreeting()}, ${user.name.split(" ")[0]}` : `Welcome, ${user.name.split(" ")[0]}`}
                    </h1>
                    <p className="text-[var(--color-text-muted)]">
                        {getDateString() || "Loading..."}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href="/settings"
                        className="p-2 rounded-lg hover:bg-[var(--color-elevated)] transition-colors"
                        aria-label="Settings"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                        </svg>
                    </Link>
                    <button onClick={handleLogout} className="btn btn-secondary text-sm">
                        Logout
                    </button>
                </div>
            </header>

            {/* Navigation */}
            <nav className="flex gap-2 mb-8 flex-wrap">
                <Link href="/weekly" className="btn btn-secondary text-sm">📆 Weekly</Link>
                <Link href="/chat" className="btn btn-secondary text-sm">💬 Chat</Link>
                <Link href="/calendar" className="btn btn-secondary text-sm">📅 Calendar</Link>
                <Link href="/review" className="btn btn-secondary text-sm">✅ Review</Link>
                <Link href="/share" className="btn btn-secondary text-sm">📤 Share</Link>
            </nav>

            {/* Today's Plan */}
            <section className="mb-8">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="font-display text-xl font-semibold">Today&apos;s Queue</h2>
                    <button
                        onClick={handleGeneratePlan}
                        className="btn btn-primary text-sm"
                        disabled={isGenerating}
                    >
                        {isGenerating ? "Generating..." : planContent ? "Regenerate" : "Generate Plan"}
                    </button>
                </div>

                {planContent ? (
                    <div className="space-y-3">
                        {planContent.message && (
                            <div className="text-center py-4 px-6 mb-2">
                                <p className="text-sm italic text-[var(--color-text-muted)]">
                                    ✨ &ldquo;{planContent.message}&rdquo;
                                </p>
                            </div>
                        )}
                        {top5Tasks.map((item: { task_id: string; justification: string; slot_time?: string }, index: number) => {
                            const task = tasks.find(t => t.id === item.task_id);
                            if (!task) return null;
                            return (
                                <div key={task.id} className="animate-fade-up" style={{ animationDelay: `${index * 50}ms` }}>
                                    <SwipeableTask
                                        taskId={task.id}
                                        title={task.title}
                                        type={task.type}
                                        onComplete={(id) => handleTaskAction(id, "complete")}
                                        onBlocked={(id) => handleTaskAction(id, "blocked")}
                                        onReschedule={(id) => handleTaskAction(id, "reschedule")}
                                        onCancel={(id) => handleTaskAction(id, "cancel")}
                                        onEdit={(id) => {
                                            const taskToEdit = tasks.find(t => t.id === id);
                                            if (taskToEdit) setEditingTask(taskToEdit);
                                        }}
                                    />
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="card p-8 text-center">
                        <p className="text-[var(--color-text-muted)] mb-4">No plan generated yet. Click &quot;Generate Plan&quot; to build your queue for today.</p>
                    </div>
                )}
            </section>

            {/* Celebration Modal */}
            {showCelebration && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="card p-8 max-w-md text-center animate-fade-up">
                        <div className="text-6xl mb-4">🎉</div>
                        <h2 className="font-display text-2xl font-bold mb-2">Amazing work!</h2>
                        <p className="text-[var(--color-text-muted)] mb-6">
                            You&apos;ve completed all tasks in your queue!
                        </p>
                        <div className="space-y-3">
                            <button
                                onClick={async () => {
                                    setShowCelebration(false);
                                    // Add next most pressing task
                                    try {
                                        const response = await fetch("/api/plan/add-next-task", { method: "POST" });
                                        if (response.ok) {
                                            router.refresh();
                                        }
                                    } catch (error) {
                                        console.error("Failed to add next task:", error);
                                    }
                                }}
                                className="btn btn-primary w-full"
                            >
                                💪 Add One More Task
                            </button>
                            <button
                                onClick={() => setShowCelebration(false)}
                                className="btn btn-secondary w-full"
                            >
                                🌴 Enjoy the rest of your day!
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Weekly Summary */}
            {weeklyDays.length > 0 && (
                <section className="mb-8">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="font-display text-xl font-semibold">This Week</h2>
                        <Link href="/weekly" className="text-sm text-[var(--color-primary)] hover:underline">
                            Full View →
                        </Link>
                    </div>
                    <div className="grid grid-cols-7 gap-2">
                        {weeklyDays.map((day, index) => {
                            const dayName = getDayName(day.date);
                            const isToday = mounted && new Date(day.date).toDateString() === new Date().toDateString();
                            const taskCount = day.tasks?.length || 0;
                            const isSundayDay = new Date(day.date).getDay() === 0;
                            // Get task titles for this day
                            const dayTasks = (day.tasks || []).map((t: { task_id: string }) => {
                                const task = tasks.find(task => task.id === t.task_id);
                                return task?.title || '';
                            }).filter(Boolean);

                            return (
                                <details
                                    key={day.date || index}
                                    className={`card p-3 cursor-pointer group ${isToday ? "border-2 border-[var(--color-primary)]" : ""}`}
                                >
                                    <summary className="text-center list-none">
                                        <p className={`text-xs font-medium ${isToday ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"}`}>
                                            {dayName}
                                        </p>
                                        <p className="text-2xl font-bold mt-1">
                                            {isSundayDay ? "3" : taskCount}
                                        </p>
                                        <p className="text-xs text-[var(--color-text-muted)]">
                                            {isSundayDay ? "Light" : `task${taskCount !== 1 ? "s" : ""}`}
                                        </p>
                                        {day.focus_area && (
                                            <span className={`pill text-xs mt-2 ${getTypeColor(day.focus_area)}`}>
                                                {day.focus_area}
                                            </span>
                                        )}
                                        {/* Task preview - truncated */}
                                        {dayTasks.length > 0 && (
                                            <p className="text-xs text-[var(--color-text-muted)] mt-2 truncate">
                                                {dayTasks[0]}{dayTasks.length > 1 ? "..." : ""}
                                            </p>
                                        )}
                                    </summary>
                                    {/* Expanded task list */}
                                    <div className="mt-3 pt-3 border-t border-[var(--color-border)] space-y-1">
                                        {dayTasks.map((title, i) => (
                                            <p key={i} className="text-xs text-[var(--color-text)] truncate">
                                                • {title}
                                            </p>
                                        ))}
                                        {dayTasks.length === 0 && (
                                            <p className="text-xs text-[var(--color-text-muted)] italic">No tasks scheduled</p>
                                        )}
                                    </div>
                                </details>
                            );
                        })}
                    </div>
                    {weeklyPlanContent?.summary && (
                        <p className="text-sm text-[var(--color-text-muted)] mt-3 italic">
                            &quot;{weeklyPlanContent.summary}&quot;
                        </p>
                    )}
                </section>
            )}

            {/* All Tasks */}
            <section className="mb-8">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="font-display text-xl font-semibold">All Tasks ({tasks.length})</h2>
                    <button onClick={() => setShowAddTask(!showAddTask)} className="btn btn-secondary text-sm">
                        {showAddTask ? "Cancel" : "+ Add Task"}
                    </button>
                </div>

                {showAddTask && (
                    <form onSubmit={handleAddTask} className="card p-4 mb-4 space-y-3">
                        <input
                            type="text"
                            className="input"
                            placeholder="Task title"
                            value={newTask.title}
                            onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                            required
                        />
                        <select
                            className="input"
                            value={newTask.type}
                            onChange={(e) => setNewTask({ ...newTask, type: e.target.value })}
                        >
                            <option value="Personal">Personal</option>
                            <option value="Work">Work</option>
                            <option value="Aspirational">Aspirational</option>
                        </select>
                        <input
                            type="text"
                            className="input"
                            placeholder="Description (optional)"
                            value={newTask.description}
                            onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                        />
                        <button type="submit" className="btn btn-primary w-full">Add Task</button>
                    </form>
                )}

                <div className="card p-4 max-h-64 overflow-y-auto space-y-2">
                    {tasks.map((task) => (
                        <SwipeableTask
                            key={task.id}
                            taskId={task.id}
                            title={task.title}
                            type={task.type}
                            onComplete={(id) => handleTaskAction(id, "complete")}
                            onBlocked={(id) => handleTaskAction(id, "blocked")}
                            onReschedule={(id) => handleTaskAction(id, "reschedule")}
                            onCancel={(id) => handleTaskAction(id, "cancel")}
                            onEdit={(id) => {
                                const taskToEdit = tasks.find(t => t.id === id);
                                if (taskToEdit) setEditingTask(taskToEdit);
                            }}
                        />
                    ))}
                    {tasks.length === 0 && (
                        <p className="text-center text-[var(--color-text-muted)] py-4">No pending tasks. Add some tasks to get started!</p>
                    )}
                </div>
            </section>

            {/* Recently Completed */}
            {completedTasks.length > 0 && (
                <section className="mb-8">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="font-display text-xl font-semibold">Recently Completed ✓</h2>
                        <Link href="/completed" className="text-sm text-[var(--color-primary)] hover:underline">
                            View All →
                        </Link>
                    </div>
                    <div className="space-y-2">
                        {completedTasks.map((task) => (
                            <div key={task.id} className="card p-3 flex items-center gap-3 opacity-70">
                                <span className="text-green-500 text-lg">✓</span>
                                <span className="flex-1 line-through text-[var(--color-text-muted)]">{task.title}</span>
                                <span className={`pill ${getTypeColor(task.type)}`}>{task.type}</span>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Goals */}
            <section>
                <h2 className="font-display text-xl font-semibold mb-4">Goals ({goals.length})</h2>
                <div className="grid gap-3 md:grid-cols-2">
                    {goals.map((goal) => (
                        <Link
                            key={goal.id}
                            href={`/goals/${goal.id}`}
                            className="card p-4 hover:shadow-lg hover:border-[var(--color-primary)] transition-all cursor-pointer"
                        >
                            <div className="flex justify-between items-start mb-2">
                                <span className="font-medium">{goal.title}</span>
                                <span className="text-xs text-[var(--color-text-muted)]">{goal.type}</span>
                            </div>
                            <div className="w-full h-2 bg-[var(--color-elevated)] rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-[var(--color-primary)] transition-all"
                                    style={{ width: `${goal.progress}%` }}
                                />
                            </div>
                            <span className="text-xs text-[var(--color-text-muted)]">{goal.progress}% complete</span>
                        </Link>
                    ))}
                    {goals.length === 0 && (
                        <p className="text-[var(--color-text-muted)]">No goals yet.</p>
                    )}
                </div>
            </section>

            {/* Edit Task Modal */}
            {editingTask && (
                <TaskEditModal
                    task={editingTask}
                    onClose={() => setEditingTask(null)}
                    onSave={async (id, updates) => {
                        await fetch(`/api/tasks/${id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify(updates),
                        });
                        router.refresh();
                        setEditingTask(null);
                    }}
                />
            )}
        </div>
    );
}

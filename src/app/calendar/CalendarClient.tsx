"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import TaskPinModal from "@/components/TaskPinModal";

interface Task {
    id: string;
    title: string;
    type: string;
    priority: string;
    deadline: string | null;
    startTime: string | null;
    goalId: string | null;
}

interface Goal {
    id: string;
    title: string;
    type: string;
}

interface Plan {
    id: string;
    date: string;
    content: string;
    type: string;
}

interface CalendarClientProps {
    tasks: Task[];
    goals: Goal[];
    weeklyPlans: Plan[];
    dailyPlans: Plan[];
}

export default function CalendarClient({ tasks, goals, weeklyPlans, dailyPlans }: CalendarClientProps) {
    const [view, setView] = useState<"month" | "week" | "day">("month");
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [currentDate, setCurrentDate] = useState<Date | null>(null);
    const [pinDate, setPinDate] = useState<Date | null>(null);

    // Initialize date on client only to prevent hydration mismatch
    useEffect(() => {
        setCurrentDate(new Date());
    }, []);

    // Show loading state until mounted
    if (!currentDate) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-[var(--color-text-muted)]">Loading calendar...</div>
            </div>
        );
    }

    const today = new Date();
    const twoWeeksFromNow = new Date();
    twoWeeksFromNow.setDate(today.getDate() + 14);

    // Week calculations
    const weekStart = new Date(currentDate);
    weekStart.setDate(currentDate.getDate() - currentDate.getDay());

    const weekDays = Array.from({ length: 7 }, (_, i) => {
        const date = new Date(weekStart);
        date.setDate(weekStart.getDate() + i);
        return date;
    });

    // Month calculations
    const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const monthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    const calendarStart = new Date(monthStart);
    calendarStart.setDate(monthStart.getDate() - monthStart.getDay());

    const monthWeeks: Date[][] = [];
    let currentWeek: Date[] = [];
    const iterDate = new Date(calendarStart);

    while (iterDate <= monthEnd || currentWeek.length > 0) {
        currentWeek.push(new Date(iterDate));
        if (currentWeek.length === 7) {
            monthWeeks.push(currentWeek);
            currentWeek = [];
            if (iterDate > monthEnd) break;
        }
        iterDate.setDate(iterDate.getDate() + 1);
    }

    const getTypeColor = (type: string) => {
        switch (type.toLowerCase()) {
            case "work": return "bg-[hsl(200,35%,50%)]";
            case "personal": return "bg-[hsl(150,30%,45%)]";
            case "aspirational": return "bg-[hsl(350,40%,60%)]";
            default: return "bg-[var(--color-primary)]";
        }
    };

    const getTypePillColor = (type: string) => {
        switch (type.toLowerCase()) {
            case "work": return "pill-work";
            case "personal": return "pill-personal";
            case "aspirational": return "pill-aspirational";
            default: return "pill-personal";
        }
    };

    // Get tasks for a specific date based on plans or deadlines/goals
    const getTasksForDate = (date: Date): Task[] => {
        const dateStr = date.toISOString().split("T")[0];
        const isWithinTwoWeeks = date <= twoWeeksFromNow;

        if (isWithinTwoWeeks) {
            // Within 2 weeks: Check daily plans first
            const dailyPlan = dailyPlans.find((p) => p.date.startsWith(dateStr));
            if (dailyPlan) {
                try {
                    const content = JSON.parse(dailyPlan.content);
                    const plannedIds = (content.top_5 || content.top_3 || []).map((t: { task_id: string }) => t.task_id);
                    return tasks.filter((t) => plannedIds.includes(t.id));
                } catch {
                    // Fallback if parse fails
                }
            }

            // Check weekly plans for this date
            for (const weeklyPlan of weeklyPlans) {
                try {
                    const content = JSON.parse(weeklyPlan.content);
                    const dayPlan = content.days?.find((d: { date: string }) => d.date === dateStr);
                    if (dayPlan && dayPlan.tasks) {
                        const plannedIds = dayPlan.tasks.map((t: { task_id: string }) => t.task_id);
                        return tasks.filter((t) => plannedIds.includes(t.id));
                    }
                } catch {
                    // Fallback if parse fails
                }
            }
        }

        // Beyond 2 weeks OR no plan found: Only show deadline-based or goal-tied tasks
        return tasks.filter((t) => {
            // Has a deadline on this date
            if (t.deadline?.startsWith(dateStr)) return true;
            // Has a goal association (tied to user plans)
            if (t.goalId && t.deadline) {
                const deadlineDate = new Date(t.deadline);
                return deadlineDate.toDateString() === date.toDateString();
            }
            return false;
        });
    };

    // Get summary info for a date (from weekly plan)
    const getDaySummary = (date: Date): { focusArea?: string; taskCount?: number } | null => {
        const dateStr = date.toISOString().split("T")[0];

        for (const weeklyPlan of weeklyPlans) {
            try {
                const content = JSON.parse(weeklyPlan.content);
                const dayPlan = content.days?.find((d: { date: string }) => d.date === dateStr);
                if (dayPlan) {
                    return {
                        focusArea: dayPlan.focus_area,
                        taskCount: dayPlan.tasks?.length || dayPlan.task_count,
                    };
                }
            } catch {
                // Ignore parse errors
            }
        }
        return null;
    };

    const isToday = (date: Date) => {
        return date.toDateString() === today.toDateString();
    };

    const isCurrentMonth = (date: Date) => {
        return date.getMonth() === currentDate.getMonth();
    };

    const isWithinPlanRange = (date: Date) => {
        return date <= twoWeeksFromNow;
    };

    const navigateMonth = (direction: number) => {
        const newDate = new Date(currentDate);
        newDate.setMonth(currentDate.getMonth() + direction);
        setCurrentDate(newDate);
    };

    const navigateWeek = (direction: number) => {
        const newDate = new Date(currentDate);
        newDate.setDate(currentDate.getDate() + (direction * 7));
        setCurrentDate(newDate);
    };

    return (
        <div className="min-h-screen p-6">
            {/* Header */}
            <header className="flex justify-between items-center mb-6 max-w-6xl mx-auto">
                <div>
                    <Link href="/dashboard" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                        ← Back to Dashboard
                    </Link>
                    <h1 className="font-display text-2xl font-bold mt-1">Calendar</h1>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setView("day")}
                        className={`btn text-sm ${view === "day" ? "btn-primary" : "btn-secondary"}`}
                    >
                        Day
                    </button>
                    <button
                        onClick={() => setView("week")}
                        className={`btn text-sm ${view === "week" ? "btn-primary" : "btn-secondary"}`}
                    >
                        Week
                    </button>
                    <button
                        onClick={() => setView("month")}
                        className={`btn text-sm ${view === "month" ? "btn-primary" : "btn-secondary"}`}
                    >
                        Month
                    </button>
                </div>
            </header>

            {/* Legend */}
            <div className="max-w-6xl mx-auto mb-4 flex gap-4 text-sm">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded border-2 border-[var(--color-primary)] bg-[var(--color-primary-muted)]"></div>
                    <span className="text-[var(--color-text-muted)]">Planned (2 weeks)</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded bg-[var(--color-border)]"></div>
                    <span className="text-[var(--color-text-muted)]">Deadline only</span>
                </div>
            </div>

            {/* Month View */}
            {view === "month" && (
                <div className="max-w-6xl mx-auto">
                    <div className="flex justify-between items-center mb-4">
                        <button onClick={() => navigateMonth(-1)} className="btn btn-secondary">←</button>
                        <h2 className="font-display text-xl font-semibold">
                            {currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                        </h2>
                        <button onClick={() => navigateMonth(1)} className="btn btn-secondary">→</button>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                            <div key={day} className="text-center text-sm font-medium text-[var(--color-text-muted)] py-2">
                                {day}
                            </div>
                        ))}

                        {monthWeeks.flat().map((date, index) => {
                            const dateTasks = getTasksForDate(date);
                            const summary = getDaySummary(date);
                            const inPlanRange = isWithinPlanRange(date);

                            return (
                                <div
                                    key={index}
                                    className={`min-h-[100px] p-2 rounded-lg border transition-all cursor-pointer hover:border-[var(--color-primary)] ${isToday(date)
                                        ? "border-2 border-[var(--color-primary)] bg-[var(--color-primary-muted)]"
                                        : isCurrentMonth(date)
                                            ? inPlanRange
                                                ? "border-[var(--color-border)] bg-[var(--color-surface)]"
                                                : "border-[var(--color-border)] bg-[var(--color-bg)]"
                                            : "border-transparent bg-[var(--color-bg)] opacity-50"
                                        }`}
                                    onClick={() => {
                                        setCurrentDate(date);
                                        setView("day");
                                    }}
                                >
                                    <div className="flex justify-between items-start">
                                        <span className={`text-sm font-medium ${isToday(date) ? "text-[var(--color-primary)]" : ""}`}>
                                            {date.getDate()}
                                        </span>
                                        {summary?.focusArea && (
                                            <span className={`text-xs px-1 rounded ${getTypePillColor(summary.focusArea)}`}>
                                                {summary.focusArea.charAt(0)}
                                            </span>
                                        )}
                                    </div>
                                    <div className="mt-1 space-y-1">
                                        {dateTasks.slice(0, 3).map((task) => (
                                            <div
                                                key={task.id}
                                                className={`text-xs truncate px-1 py-0.5 rounded text-white ${getTypeColor(task.type)}`}
                                                title={task.title}
                                            >
                                                {task.title}
                                            </div>
                                        ))}
                                        {dateTasks.length > 3 && (
                                            <div className="text-xs text-[var(--color-text-muted)]">
                                                +{dateTasks.length - 3} more
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Week View */}
            {view === "week" && (
                <div className="max-w-6xl mx-auto">
                    <div className="flex justify-between items-center mb-4">
                        <button onClick={() => navigateWeek(-1)} className="btn btn-secondary">←</button>
                        <h2 className="font-display text-xl font-semibold">
                            Week of {weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </h2>
                        <button onClick={() => navigateWeek(1)} className="btn btn-secondary">→</button>
                    </div>

                    <div className="grid grid-cols-7 gap-2">
                        {weekDays.map((date, index) => {
                            const dateTasks = getTasksForDate(date);
                            const summary = getDaySummary(date);
                            const inPlanRange = isWithinPlanRange(date);

                            return (
                                <div
                                    key={index}
                                    className={`min-h-[300px] p-3 rounded-xl border ${isToday(date)
                                        ? "border-2 border-[var(--color-primary)] bg-[var(--color-primary-muted)]"
                                        : inPlanRange
                                            ? "border-[var(--color-border)] bg-[var(--color-surface)]"
                                            : "border-[var(--color-border)] bg-[var(--color-bg)]"
                                        }`}
                                >
                                    <div className="text-center mb-3">
                                        <p className="text-xs text-[var(--color-text-muted)]">
                                            {date.toLocaleDateString("en-US", { weekday: "short" })}
                                        </p>
                                        <p className={`text-lg font-bold ${isToday(date) ? "text-[var(--color-primary)]" : ""}`}>
                                            {date.getDate()}
                                        </p>
                                        {summary?.focusArea && (
                                            <span className={`pill text-xs ${getTypePillColor(summary.focusArea)}`}>
                                                {summary.focusArea}
                                            </span>
                                        )}
                                    </div>
                                    <div className="space-y-2">
                                        {dateTasks.map((task) => (
                                            <div
                                                key={task.id}
                                                onClick={() => setSelectedTask(task)}
                                                className={`text-xs p-2 rounded-lg text-white cursor-pointer hover:opacity-80 ${getTypeColor(task.type)}`}
                                            >
                                                {task.title}
                                            </div>
                                        ))}
                                        {dateTasks.length === 0 && (
                                            <p className="text-xs text-[var(--color-text-muted)] text-center">
                                                {inPlanRange ? "No tasks" : "—"}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Day View */}
            {view === "day" && (
                <div className="max-w-2xl mx-auto">
                    <div className="flex justify-between items-center mb-4">
                        <button
                            onClick={() => {
                                const newDate = new Date(currentDate);
                                newDate.setDate(currentDate.getDate() - 1);
                                setCurrentDate(newDate);
                            }}
                            className="btn btn-secondary"
                        >
                            ←
                        </button>
                        <div className="text-center">
                            <h2 className="font-display text-xl font-semibold">
                                {currentDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                            </h2>
                            {getDaySummary(currentDate)?.focusArea && (
                                <span className={`pill text-sm ${getTypePillColor(getDaySummary(currentDate)!.focusArea!)}`}>
                                    Focus: {getDaySummary(currentDate)!.focusArea}
                                </span>
                            )}
                        </div>
                        <button
                            onClick={() => {
                                const newDate = new Date(currentDate);
                                newDate.setDate(currentDate.getDate() + 1);
                                setCurrentDate(newDate);
                            }}
                            className="btn btn-secondary"
                        >
                            →
                        </button>
                    </div>

                    {/* Pin Task Button */}
                    <div className="mb-4 flex justify-center">
                        <button
                            onClick={() => setPinDate(new Date(currentDate))}
                            className="btn btn-secondary text-sm"
                        >
                            📌 Pin a Task to This Day
                        </button>
                    </div>

                    <div className="space-y-3">
                        {getTasksForDate(currentDate).map((task) => (
                            <div
                                key={task.id}
                                className="card p-4 cursor-pointer hover:shadow-lg transition-shadow"
                                onClick={() => setSelectedTask(task)}
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-medium">{task.title}</h3>
                                        {task.deadline && (
                                            <p className="text-sm text-[var(--color-text-muted)]">
                                                Due: {new Date(task.deadline).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                                            </p>
                                        )}
                                    </div>
                                    <span className={`pill ${getTypePillColor(task.type)}`}>{task.type}</span>
                                </div>
                            </div>
                        ))}
                        {getTasksForDate(currentDate).length === 0 && (
                            <div className="card p-8 text-center">
                                <p className="text-[var(--color-text-muted)]">
                                    {isWithinPlanRange(currentDate)
                                        ? "No tasks scheduled for this day."
                                        : "Only tasks with deadlines or goal associations appear beyond 2 weeks."}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Task Detail Modal */}
            {selectedTask && (
                <div
                    className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                    onClick={() => setSelectedTask(null)}
                >
                    <div
                        className="card p-6 max-w-md w-full animate-fade-up"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-start mb-4">
                            <h2 className="font-display text-xl font-semibold">{selectedTask.title}</h2>
                            <button
                                onClick={() => setSelectedTask(null)}
                                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="space-y-3">
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-[var(--color-text-muted)]">Type:</span>
                                <span className={`pill ${getTypePillColor(selectedTask.type)}`}>{selectedTask.type}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-[var(--color-text-muted)]">Priority:</span>
                                <span className="text-sm font-medium capitalize">{selectedTask.priority}</span>
                            </div>
                            {selectedTask.deadline && (
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-[var(--color-text-muted)]">Deadline:</span>
                                    <span className="text-sm">{new Date(selectedTask.deadline).toLocaleString()}</span>
                                </div>
                            )}
                            {selectedTask.goalId && (
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-[var(--color-text-muted)]">Goal:</span>
                                    <span className="text-sm">{goals.find(g => g.id === selectedTask.goalId)?.title || "Associated"}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Task Pin Modal */}
            {pinDate && (
                <TaskPinModal
                    date={pinDate}
                    availableTasks={tasks}
                    onClose={() => setPinDate(null)}
                />
            )}
        </div>
    );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Task {
    id: string;
    title: string;
    type: string;
}

interface DayPlan {
    date: string;
    tasks: { task_id: string; slot_time: string; type: string }[];
    focus_area: string;
}

interface WeeklyPlanContent {
    days: DayPlan[];
    summary: string;
    conflicts: string[];
    aspirational_slots: number;
}

interface WeeklyPlanClientProps {
    userName: string;
    tasks: Task[];
    planContent: WeeklyPlanContent | null;
    planDate: string | null;
}

export default function WeeklyPlanClient({ userName, tasks, planContent, planDate }: WeeklyPlanClientProps) {
    const router = useRouter();
    const [isGenerating, setIsGenerating] = useState(false);

    const handleGenerate = async () => {
        setIsGenerating(true);
        try {
            const response = await fetch("/api/plan/weekly", { method: "POST" });
            if (response.ok) {
                router.refresh();
            }
        } catch (error) {
            console.error("Failed to generate weekly plan:", error);
        } finally {
            setIsGenerating(false);
        }
    };

    const getTypeColor = (type: string) => {
        switch (type.toLowerCase()) {
            case "work": return "bg-[hsl(200,35%,50%)]";
            case "personal": return "bg-[hsl(150,30%,45%)]";
            case "aspirational": return "bg-[hsl(350,40%,60%)]";
            default: return "bg-[var(--color-primary)]";
        }
    };

    const getFocusColor = (focus: string) => {
        switch (focus.toLowerCase()) {
            case "work": return "text-[hsl(200,35%,40%)] bg-[hsl(200,35%,90%)]";
            case "personal": return "text-[hsl(150,30%,35%)] bg-[hsl(150,30%,90%)]";
            case "aspirational": return "text-[hsl(350,40%,50%)] bg-[hsl(350,40%,95%)]";
            default: return "text-[var(--color-text-muted)] bg-[var(--color-elevated)]";
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return {
            day: date.toLocaleDateString("en-US", { weekday: "short" }),
            date: date.getDate(),
            month: date.toLocaleDateString("en-US", { month: "short" }),
        };
    };

    const isToday = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        return date.toDateString() === today.toDateString();
    };

    return (
        <div className="min-h-screen p-6 max-w-6xl mx-auto">
            {/* Header */}
            <header className="mb-8">
                <Link href="/dashboard" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                    ← Back to Dashboard
                </Link>
                <div className="flex justify-between items-center mt-2">
                    <div>
                        <h1 className="font-display text-2xl font-bold">Weekly Plan</h1>
                        <p className="text-[var(--color-text-muted)]">
                            {planDate
                                ? `Generated ${new Date(planDate).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}`
                                : "Plan your week ahead"}
                        </p>
                    </div>
                    <button
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="btn btn-primary"
                    >
                        {isGenerating ? "Generating..." : planContent ? "Regenerate" : "Generate Weekly Plan"}
                    </button>
                </div>
            </header>

            {planContent ? (
                <>
                    {/* Summary Card */}
                    <div className="card p-6 mb-6">
                        <div className="flex items-start gap-4">
                            <div className="text-4xl">📅</div>
                            <div className="flex-1">
                                <h2 className="font-display text-lg font-semibold mb-2">Week Overview</h2>
                                <p className="text-[var(--color-text-muted)]">{planContent.summary}</p>
                                <div className="flex gap-4 mt-4">
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-[var(--color-primary)]">
                                            {planContent.aspirational_slots}
                                        </div>
                                        <div className="text-xs text-[var(--color-text-muted)]">Aspirational Days</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-[hsl(200,35%,50%)]">
                                            {planContent.days.filter(d => d.focus_area.toLowerCase() === "work").length}
                                        </div>
                                        <div className="text-xs text-[var(--color-text-muted)]">Work Focus Days</div>
                                    </div>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-[hsl(150,30%,45%)]">
                                            {planContent.days.filter(d => d.focus_area.toLowerCase() === "personal").length}
                                        </div>
                                        <div className="text-xs text-[var(--color-text-muted)]">Personal Days</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Conflicts Warning */}
                    {planContent.conflicts && planContent.conflicts.length > 0 && (
                        <div className="card p-4 mb-6 bg-amber-50 border-amber-200">
                            <h3 className="font-medium text-amber-800 mb-2">⚠️ Potential Conflicts</h3>
                            <ul className="text-sm text-amber-700 space-y-1">
                                {planContent.conflicts.map((conflict, i) => (
                                    <li key={i}>• {conflict}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* 7-Day Grid */}
                    <div className="grid grid-cols-7 gap-2">
                        {planContent.days.map((day) => {
                            const { day: dayName, date, month } = formatDate(day.date);
                            return (
                                <div
                                    key={day.date}
                                    className={`card p-3 ${isToday(day.date) ? "ring-2 ring-[var(--color-primary)]" : ""}`}
                                >
                                    {/* Day Header */}
                                    <div className="text-center mb-3">
                                        <div className={`text-xs font-medium ${isToday(day.date) ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"}`}>
                                            {dayName}
                                        </div>
                                        <div className={`text-xl font-bold ${isToday(day.date) ? "text-[var(--color-primary)]" : ""}`}>
                                            {date}
                                        </div>
                                        <div className="text-xs text-[var(--color-text-muted)]">{month}</div>
                                    </div>

                                    {/* Focus Badge */}
                                    <div className={`text-xs font-medium px-2 py-1 rounded-full text-center mb-3 ${getFocusColor(day.focus_area)}`}>
                                        {day.focus_area}
                                    </div>

                                    {/* Tasks */}
                                    <div className="space-y-1">
                                        {day.tasks.map((t) => {
                                            const task = tasks.find((tk) => tk.id === t.task_id);
                                            if (!task) return null;
                                            return (
                                                <div
                                                    key={t.task_id}
                                                    className={`text-xs p-1.5 rounded text-white truncate ${getTypeColor(task.type)}`}
                                                    title={task.title}
                                                >
                                                    {task.title}
                                                </div>
                                            );
                                        })}
                                        {day.tasks.length === 0 && (
                                            <p className="text-xs text-[var(--color-text-muted)] text-center">No tasks</p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            ) : (
                <div className="card p-12 text-center">
                    <div className="text-6xl mb-4">📆</div>
                    <h2 className="font-display text-xl font-semibold mb-2">No Weekly Plan Yet</h2>
                    <p className="text-[var(--color-text-muted)] mb-6">
                        Generate a weekly plan to see your tasks distributed across the next 7 days.
                    </p>
                    <button
                        onClick={handleGenerate}
                        disabled={isGenerating}
                        className="btn btn-primary"
                    >
                        {isGenerating ? "Generating..." : "Generate Weekly Plan"}
                    </button>
                </div>
            )}
        </div>
    );
}

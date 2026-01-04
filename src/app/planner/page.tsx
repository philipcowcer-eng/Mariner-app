
"use client";

import React, { useState, useEffect } from "react";
import { format, addMonths, subMonths, startOfMonth, endOfMonth, isSameDay } from "date-fns";
import CalendarGrid from "@/components/CalendarGrid";
import TaskItem from "@/components/TaskItem";
import { useRouter } from "next/navigation";
import TaskEditModal from "@/components/TaskEditModal";

interface Task {
    id: string;
    title: string;
    status: string;
    priority: string;
    deadline?: string | null;
    goalTitle?: string | null;
}

export default function PlannerPage() {
    const router = useRouter();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());

    // Data State
    const [monthTasks, setMonthTasks] = useState<Task[]>([]); // For Calendar Dots & Day View
    const [outstandingTasks, setOutstandingTasks] = useState<Task[]>([]); // For Scrolling List
    const [loading, setLoading] = useState(true);

    // Interaction State
    const [newTaskTitle, setNewTaskTitle] = useState("");
    const [isAdding, setIsAdding] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);

    // Initial Fetch
    useEffect(() => {
        fetchAllData();
    }, [currentMonth]);

    const fetchAllData = async () => {
        setLoading(true);
        await Promise.all([fetchMonthTasks(), fetchOutstandingTasks()]);
        setLoading(false);
    };

    const fetchMonthTasks = async () => {
        const start = startOfMonth(currentMonth).toISOString();
        const end = endOfMonth(currentMonth).toISOString();
        try {
            const res = await fetch(`/api/tasks?start=${start}&end=${end}`);
            if (res.status === 401) return router.push("/login");
            if (res.ok) {
                const data = await res.json();
                setMonthTasks(data.tasks);
            }
        } catch (error) {
            console.error("Error fetching month tasks:", error);
        }
    };

    const fetchOutstandingTasks = async () => {
        try {
            const res = await fetch(`/api/tasks?status=pending`);
            if (res.ok) {
                const data = await res.json();
                setOutstandingTasks(data.tasks);
            }
        } catch (error) {
            console.error("Error fetching outstanding tasks:", error);
        }
    };

    const handleMonthChange = (direction: "prev" | "next") => {
        setCurrentMonth(prev => direction === "prev" ? subMonths(prev, 1) : addMonths(prev, 1));
    };

    const handleTaskAction = async (id: string, action: "complete" | "blocked" | "reschedule" | "canceled") => {
        const status = action === "complete" ? "done" : action === "canceled" ? "dropped" : "pending";
        // If reschedule -> open modal? Or just set status? For now standard action.

        // Optimistic Updates
        const updateTaskInList = (list: Task[]) => list.map(t => t.id === id ? { ...t, status } : t);
        const removeFromOutstanding = (list: Task[]) => list.filter(t => t.id !== id);

        if (status === "done" || status === "dropped") {
            setOutstandingTasks(prev => removeFromOutstanding(prev));
            // For month tasks (day view), we keep them but mark as done
            setMonthTasks(prev => updateTaskInList(prev));
        } else {
            setMonthTasks(prev => updateTaskInList(prev));
            // Re-fetch outstanding to be safe or update if present
            fetchOutstandingTasks();
        }

        try {
            await fetch(`/api/tasks/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
            });
            // Re-fetch to sync exact state
            fetchAllData();
        } catch (error) {
            console.error("Failed to update task:", error);
            fetchAllData(); // Revert on error
        }
    };

    const handleEditTask = async (id: string, updates: { title: string; priority: string; deadline: string | null }) => {
        try {
            await fetch(`/api/tasks/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });
            setEditingTask(null);
            fetchAllData();
        } catch (error) {
            console.error("Failed to edit task:", error);
        }
    };

    const handleAddTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;

        setIsAdding(true);
        try {
            const deadline = new Date(selectedDate);
            deadline.setHours(9, 0, 0, 0);

            const res = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: newTaskTitle,
                    priority: "medium",
                    deadline: deadline.toISOString(),
                }),
            });

            if (res.ok) {
                setNewTaskTitle("");
                fetchAllData();
            }
        } catch (error) {
            console.error("Failed to add task:", error);
        } finally {
            setIsAdding(false);
        }
    };

    // Derived State
    const selectedDayTasks = monthTasks.filter(t =>
        t.deadline && isSameDay(new Date(t.deadline), selectedDate)
    );

    const openEditModal = (id: string) => {
        const task = [...monthTasks, ...outstandingTasks].find(t => t.id === id);
        if (task) setEditingTask(task);
    };

    return (
        <div className="max-w-7xl mx-auto p-4 md:p-8 flex flex-col lg:flex-row gap-8 min-h-screen">

            {/* Main Calendar Area */}
            <div className="flex-1 flex flex-col">
                <header className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-3xl font-display font-bold text-[var(--color-text)]">Planner</h1>
                        <p className="text-gray-500 text-lg">Organize your month</p>
                    </div>
                    <div className="flex items-center gap-2 bg-[var(--color-surface)] rounded-xl p-1 border border-[var(--color-border)] shadow-sm">
                        <button onClick={() => handleMonthChange("prev")} className="p-2 hover:bg-[var(--color-elevated)] rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors">
                            ←
                        </button>
                        <span className="px-4 font-semibold min-w-[140px] text-center text-[var(--color-text)]">
                            {format(currentMonth, "MMMM yyyy")}
                        </span>
                        <button onClick={() => handleMonthChange("next")} className="p-2 hover:bg-[var(--color-elevated)] rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors">
                            →
                        </button>
                    </div>
                </header>

                <div className="bg-[var(--color-surface)] rounded-2xl p-4 md:p-6 shadow-sm border border-[var(--color-border)]">
                    <CalendarGrid
                        currentMonth={currentMonth}
                        selectedDate={selectedDate}
                        onDateSelect={setSelectedDate}
                        tasks={monthTasks}
                    />
                </div>
            </div>

            {/* Side Panel */}
            <div className="w-full lg:w-[400px] flex flex-col gap-6 h-[calc(100vh-4rem)] sticky top-8">

                {/* Selected Day Section */}
                <div className="bg-[var(--color-bg)] rounded-xl p-4 border border-[var(--color-border)] flex-shrink-0 max-h-[40%] flex flex-col">
                    <div className="mb-4">
                        <h2 className="text-xl font-bold font-display flex items-baseline gap-2">
                            {format(selectedDate, "EEEE")}
                            <span className="text-gray-400 font-normal text-base">{format(selectedDate, "MMM d")}</span>
                        </h2>
                    </div>

                    {/* Quick Add */}
                    <form onSubmit={handleAddTask} className="mb-4">
                        <input
                            type="text"
                            placeholder="Add task for this day..."
                            className="w-full px-4 py-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] shadow-sm focus:ring-2 focus:ring-[var(--color-primary)] focus:outline-none transition-all"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            disabled={isAdding}
                        />
                    </form>

                    <div className="overflow-y-auto pr-2 flex-1">
                        {selectedDayTasks.length === 0 ? (
                            <div className="text-center py-6 text-gray-400">
                                <p className="text-sm">No tasks for this day.</p>
                            </div>
                        ) : (
                            selectedDayTasks.map(task => (
                                <TaskItem
                                    key={task.id}
                                    task={task}
                                    onAction={handleTaskAction} // Pass single handler
                                    onEdit={openEditModal}
                                />
                            ))
                        )}
                    </div>
                </div>

                {/* Outstanding Tasks Section */}
                <div className="bg-[var(--color-bg)] rounded-xl p-4 border border-[var(--color-border)] flex-1 flex flex-col min-h-0">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-xl font-bold font-display">Outstanding Tasks</h2>
                        <span className="bg-[var(--color-primary)]/10 text-[var(--color-primary)] px-2.5 py-1 rounded-full text-xs font-semibold">
                            {outstandingTasks.length}
                        </span>
                    </div>

                    <div className="overflow-y-auto pr-2 flex-1 space-y-2">
                        {outstandingTasks.length === 0 ? (
                            <div className="text-center py-10 text-gray-400">
                                <p>All caught up!</p>
                            </div>
                        ) : (
                            outstandingTasks.map(task => (
                                <TaskItem
                                    key={`outstanding-${task.id}`}
                                    task={task}
                                    onAction={handleTaskAction}
                                    onEdit={openEditModal}
                                />
                            ))
                        )}
                    </div>
                </div>

            </div>

            {/* Edit Modal */}
            {editingTask && (
                <TaskEditModal
                    task={editingTask}
                    onSave={handleEditTask}
                    onClose={() => setEditingTask(null)}
                />
            )}
        </div>
    );
}

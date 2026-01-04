"use client";

import React from "react";
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, isToday } from "date-fns";

interface Task {
    id: string;
    deadline?: string | Date | null;
}

interface CalendarGridProps {
    currentMonth: Date;
    selectedDate: Date | null;
    onDateSelect: (date: Date) => void;
    tasks: Task[];
}

export default function CalendarGrid({ currentMonth, selectedDate, onDateSelect, tasks }: CalendarGridProps) {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const days = eachDayOfInterval({
        start: startDate,
        end: endDate,
    });

    const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    return (
        <div className="w-full">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 mb-3">
                {weekDays.map((day) => (
                    <div key={day} className="text-center text-xs font-medium text-[var(--color-text-muted)] uppercase tracking-wider py-2">
                        {day}
                    </div>
                ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-2">
                {days.map((day) => {
                    const isCurrentMonth = isSameMonth(day, monthStart);
                    const isSelected = selectedDate && isSameDay(day, selectedDate);
                    const isCurrentDay = isToday(day);

                    const dayTasks = tasks.filter(t => t.deadline && isSameDay(new Date(t.deadline), day));
                    const hasTasks = dayTasks.length > 0;
                    const taskCount = dayTasks.length;

                    return (
                        <button
                            key={day.toISOString()}
                            onClick={() => onDateSelect(day)}
                            className={`
                                relative h-14 md:h-20 rounded-xl flex flex-col items-center justify-start pt-2 transition-all
                                ${!isCurrentMonth
                                    ? "text-[var(--color-text-muted)]/40 bg-transparent"
                                    : "text-[var(--color-text)] bg-[var(--color-surface)] hover:bg-[var(--color-elevated)] hover:shadow-sm"
                                }
                                ${isSelected
                                    ? "ring-2 ring-[var(--color-primary)] ring-offset-2 ring-offset-[var(--color-bg)] z-10 shadow-md"
                                    : ""
                                }
                                ${isCurrentDay && !isSelected
                                    ? "bg-[var(--color-primary)]/10 text-[var(--color-primary)] font-semibold"
                                    : ""
                                }
                            `}
                        >
                            <span className={`text-sm ${isCurrentDay ? "font-bold" : "font-medium"}`}>
                                {format(day, "d")}
                            </span>

                            {/* Task Indicators */}
                            {hasTasks && (
                                <div className="mt-auto mb-2 flex gap-1 items-center">
                                    {Array.from({ length: Math.min(taskCount, 3) }).map((_, i) => (
                                        <div
                                            key={i}
                                            className={`w-1.5 h-1.5 rounded-full ${isCurrentDay
                                                    ? "bg-[var(--color-primary)]"
                                                    : "bg-[var(--color-text-muted)]"
                                                }`}
                                        />
                                    ))}
                                    {taskCount > 3 && (
                                        <span className="text-[10px] text-[var(--color-text-muted)]">+{taskCount - 3}</span>
                                    )}
                                </div>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

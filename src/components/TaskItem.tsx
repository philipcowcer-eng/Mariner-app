
"use client";

import React, { useState, useRef, TouchEvent, useEffect } from "react";
import { format } from "date-fns";

interface TaskProps {
    task: {
        id: string;
        title: string;
        status: string;
        priority: string;
        deadline?: string | Date | null;
        goalTitle?: string | null;
    };
    onAction: (id: string, action: "complete" | "blocked" | "reschedule" | "canceled") => void;
    onEdit?: (id: string) => void;
}

export default function TaskItem({ task, onAction, onEdit }: TaskProps) {
    const [isSwipeOpen, setIsSwipeOpen] = useState(false);
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchDelta, setTouchDelta] = useState(0);
    const [isMobile, setIsMobile] = useState(false);

    const isDone = task.status === "done" || task.status === "canceled";
    const isCanceled = task.status === "canceled";

    const ACTION_BAR_WIDTH = 350;
    const SWIPE_THRESHOLD = 50;

    // Detect mobile on mount
    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    const priorityColor = {
        low: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
        medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300",
        high: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300",
        critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300",
    }[task.priority] || "bg-gray-100 text-gray-800";

    const handleAction = (action: "complete" | "blocked" | "reschedule" | "canceled") => {
        setIsSwipeOpen(false);
        setTouchDelta(0);
        setTimeout(() => onAction(task.id, action), 200);
    };

    // Touch handlers for mobile swipe
    const handleTouchStart = (e: TouchEvent) => {
        if (isDone) return;
        setTouchStart(e.touches[0].clientX);
    };

    const handleTouchMove = (e: TouchEvent) => {
        if (touchStart === null || isDone) return;
        const currentTouch = e.touches[0].clientX;
        const delta = currentTouch - touchStart;
        if (delta > 0) {
            setTouchDelta(Math.min(delta, ACTION_BAR_WIDTH));
        }
    };

    const handleTouchEnd = () => {
        if (touchDelta > SWIPE_THRESHOLD) {
            setIsSwipeOpen(true);
            setTouchDelta(ACTION_BAR_WIDTH);
        } else {
            setIsSwipeOpen(false);
            setTouchDelta(0);
        }
        setTouchStart(null);
    };

    // Mobile: use swipe state; Desktop: pure CSS hover (no inline transform)
    const mobileTranslateX = isSwipeOpen ? ACTION_BAR_WIDTH : touchDelta;
    const useMobileTransform = isMobile && (touchStart !== null || isSwipeOpen || touchDelta > 0);

    return (
        <div
            className="relative overflow-hidden rounded-xl mb-3 group"
            onMouseLeave={() => {
                if (!isMobile) {
                    setIsSwipeOpen(false);
                    setTouchDelta(0);
                }
            }}
        >
            {/* Action Panel (behind the card) */}
            <div
                className={`absolute left-0 top-0 bottom-0 flex items-stretch z-0
                    opacity-0 transition-opacity duration-200
                    ${isMobile ? (mobileTranslateX > 0 ? "opacity-100" : "") : "md:group-hover:opacity-100"}
                `}
                style={{ width: ACTION_BAR_WIDTH }}
            >
                <button
                    onClick={() => handleAction("complete")}
                    className="flex-1 bg-green-600 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-green-700 transition-colors"
                >
                    <span className="text-lg mb-0.5">✓</span>
                    Done
                </button>
                <button
                    onClick={() => handleAction("blocked")}
                    className="flex-1 bg-amber-500 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-amber-600 transition-colors"
                >
                    <span className="text-lg mb-0.5">⏸</span>
                    Blocked
                </button>
                <button
                    onClick={() => handleAction("reschedule")}
                    className="flex-1 bg-blue-500 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-blue-600 transition-colors"
                >
                    <span className="text-lg mb-0.5">↻</span>
                    Later
                </button>
                <button
                    onClick={() => handleAction("canceled")}
                    className="flex-1 bg-red-500 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-red-600 transition-colors"
                >
                    <span className="text-lg mb-0.5">✕</span>
                    Cancel
                </button>
                {onEdit && (
                    <button
                        onClick={() => {
                            setIsSwipeOpen(false);
                            setTouchDelta(0);
                            onEdit(task.id);
                        }}
                        className="flex-1 bg-gray-600 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-gray-700 transition-colors"
                    >
                        <span className="text-lg mb-0.5">✏️</span>
                        Edit
                    </button>
                )}
            </div>

            {/* Main Card */}
            <div
                className={`relative p-4 select-none z-10
                    ${isDone
                        ? "bg-[var(--color-bg-secondary)] opacity-60"
                        : "bg-[var(--color-bg)] border border-[var(--color-border)] hover:shadow-md"
                    }
                    ${!isDone && !isMobile ? "md:group-hover:translate-x-[350px] transition-transform duration-200" : ""}
                `}
                style={useMobileTransform ? {
                    transform: `translateX(${mobileTranslateX}px)`,
                    transition: touchStart !== null ? "none" : "transform 0.25s ease-out",
                } : undefined}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                <div className="flex items-center gap-4">
                    {/* Status indicator */}
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0
                        ${isDone
                            ? isCanceled
                                ? "bg-gray-400 border-gray-400 text-white"
                                : "bg-green-500 border-green-500 text-white"
                            : "border-gray-400"
                        }`}
                    >
                        {isDone && (
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3}
                                    d={isCanceled ? "M6 18L18 6M6 6l12 12" : "M5 13l4 4L19 7"} />
                            </svg>
                        )}
                    </div>

                    {/* Content */}
                    <div className="flex flex-col min-w-0 flex-1">
                        <span className={`font-medium text-lg truncate transition-all 
                            ${isDone ? "line-through text-gray-500" : "text-[var(--color-text)]"}
                            ${isCanceled ? "text-gray-400" : ""}
                        `}>
                            {task.title}
                        </span>

                        <div className="flex items-center gap-2 text-xs mt-1 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full uppercase font-bold tracking-wider ${priorityColor}`}>
                                {task.priority}
                            </span>
                            {task.goalTitle && (
                                <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300">
                                    🎯 {task.goalTitle}
                                </span>
                            )}
                            {task.deadline && (
                                <span className={`flex items-center gap-1 ${isDone ? "text-gray-400" : "text-gray-500"}`}>
                                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    {format(new Date(task.deadline), "MMM d")}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}


"use client";

import React, { useState, TouchEvent, useEffect } from "react";
import { format } from "date-fns";

interface SwipeableTaskProps {
    taskId: string;
    title: string;
    type: string;
    priority?: string; // Add priority if possible, or fallback
    status?: string;
    deadline?: string | Date | null;
    onComplete: (taskId: string) => void;
    onBlocked: (taskId: string) => void;
    onReschedule: (taskId: string) => void;
    onCancel: (taskId: string) => void;
    onEdit?: (taskId: string) => void;
}

export default function SwipeableTask({
    taskId,
    title,
    type,
    priority = "medium", // Default until Goals passes actual priority
    status = "pending",
    deadline,
    onComplete,
    onBlocked,
    onReschedule,
    onCancel,
    onEdit,
}: SwipeableTaskProps) {
    const [isSwipeOpen, setIsSwipeOpen] = useState(false);
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchDelta, setTouchDelta] = useState(0);
    const [isMobile, setIsMobile] = useState(false);

    const isDone = status === "done" || status === "canceled";
    const isCanceled = status === "canceled"; // Infer from status string?

    const ACTION_BAR_WIDTH = 350;
    const SWIPE_THRESHOLD = 50;

    // Detect mobile
    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    const handleAction = (action: "complete" | "blocked" | "reschedule" | "cancel") => {
        setIsSwipeOpen(false);
        setTouchDelta(0);
        setTimeout(() => {
            if (action === "complete") onComplete(taskId);
            else if (action === "blocked") onBlocked(taskId);
            else if (action === "reschedule") onReschedule(taskId);
            else onCancel(taskId);
        }, 200);
    };

    // Touch handlers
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

    const mobileTranslateX = isSwipeOpen ? ACTION_BAR_WIDTH : touchDelta;
    const useMobileTransform = isMobile && (touchStart !== null || isSwipeOpen || touchDelta > 0);

    const getTypeColor = (typeStr: string) => {
        // Existing pill logic or priority logic?
        // TaskItem uses priorityColor. SwipeableTask used type color pills.
        // Let's stick to Type Pill for Goals context as it might be relevant?
        // Actually, let's match TaskItem style for consistency?
        // TaskItem shows Priority + Goal Title.
        // SwipeableTask shows Title + Type Pill.
        // I'll keep Type Pill for now but add Edit button.
        switch (typeStr.toLowerCase()) {
            case "work": return "bg-blue-100 text-blue-800";
            case "personal": return "bg-green-100 text-green-800";
            case "aspirational": return "bg-purple-100 text-purple-800";
            default: return "bg-gray-100 text-gray-800";
        }
    };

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
                <button onClick={() => handleAction("complete")} className="flex-1 bg-green-600 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-green-700 transition-colors">
                    <span className="text-lg mb-0.5">✓</span> Done
                </button>
                <button onClick={() => handleAction("blocked")} className="flex-1 bg-amber-500 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-amber-600 transition-colors">
                    <span className="text-lg mb-0.5">⏸</span> Blocked
                </button>
                <button onClick={() => handleAction("reschedule")} className="flex-1 bg-blue-500 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-blue-600 transition-colors">
                    <span className="text-lg mb-0.5">↻</span> Later
                </button>
                <button onClick={() => handleAction("cancel")} className="flex-1 bg-red-500 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-red-600 transition-colors">
                    <span className="text-lg mb-0.5">✕</span> Cancel
                </button>
                {onEdit && (
                    <button
                        onClick={() => {
                            setIsSwipeOpen(false);
                            setTouchDelta(0);
                            onEdit(taskId);
                        }}
                        className="flex-1 bg-gray-600 text-white flex flex-col items-center justify-center text-xs font-medium hover:bg-gray-700 transition-colors"
                    >
                        <span className="text-lg mb-0.5">✏️</span> Edit
                    </button>
                )}
            </div>

            {/* Main Card */}
            <div
                className={`relative p-4 select-none z-10
                    ${isDone ? "bg-[var(--color-bg-secondary)] opacity-60" : "bg-[var(--color-bg)] border border-[var(--color-border)] hover:shadow-md"}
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
                <div className="flex items-center gap-3">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                            <span className={`font-medium ${isDone ? "line-through text-gray-500" : ""}`}>{title}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full uppercase font-bold tracking-wider ${getTypeColor(type)}`}>{type}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

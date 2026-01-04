
"use client";

import React from "react";

interface ProgressBarProps {
    total: number;
    completed: number;
}

export default function ProgressBar({ total, completed }: ProgressBarProps) {
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

    // Gradient colors based on progress
    const getGradient = () => {
        if (percentage < 30) return "from-red-500 to-orange-500";
        if (percentage < 70) return "from-orange-500 to-yellow-500";
        return "from-green-500 to-emerald-500";
    };

    return (
        <div className="w-full">
            <div className="flex justify-between items-end mb-2">
                <div>
                    <span className="text-3xl font-bold font-display text-[var(--color-primary)]">
                        {Math.round(percentage)}%
                    </span>
                    <span className="text-sm text-gray-500 ml-2 font-medium uppercase tracking-wide">
                        Daily Progress
                    </span>
                </div>
                <span className="text-sm font-medium text-gray-600">
                    {completed}/{total} Tasks
                </span>
            </div>

            <div className="h-4 w-full bg-gray-100 rounded-full overflow-hidden shadow-inner dark:bg-gray-800">
                <div
                    className={`h-full rounded-full transition-all duration-1000 ease-out bg-gradient-to-r ${getGradient()}`}
                    style={{ width: `${percentage}%` }}
                />
            </div>
        </div>
    );
}


"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
    { href: "/dashboard", label: "Today", icon: "📋" },
    { href: "/planner", label: "Planner", icon: "📅" },
    { href: "/chat", label: "Chat", icon: "💬" },
    { href: "/goals", label: "Goals", icon: "🎯" },
    { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function BottomNav() {
    const pathname = usePathname();

    // Don't show nav on login/signup pages
    if (pathname === "/login" || pathname === "/signup") {
        return null;
    }

    return (
        <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-gray-900 border-t border-[var(--color-border)] shadow-lg">
            <div className="max-w-4xl mx-auto flex justify-around items-center h-16">
                {navItems.map(item => {
                    const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors
                ${isActive
                                    ? "text-[var(--color-primary)] font-semibold"
                                    : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-200"
                                }`}
                        >
                            <span className="text-xl">{item.icon}</span>
                            <span className="text-xs">{item.label}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}

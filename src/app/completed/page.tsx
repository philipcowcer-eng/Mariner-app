import { redirect } from "next/navigation";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function CompletedTasksPage() {
    const userId = await getSessionUserId();

    if (!userId) {
        redirect("/login");
    }

    const completedTasks = await prisma.task.findMany({
        where: { userId, status: "done" },
        orderBy: { updatedAt: "desc" },
    });

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
    });

    // Group tasks by date completed
    const groupedTasks: Record<string, typeof completedTasks> = {};
    completedTasks.forEach(task => {
        const date = task.updatedAt.toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
        });
        if (!groupedTasks[date]) {
            groupedTasks[date] = [];
        }
        groupedTasks[date].push(task);
    });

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
            <header className="mb-8">
                <Link href="/dashboard" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                    ← Back to Dashboard
                </Link>
                <h1 className="font-display text-3xl font-bold mt-2">Completed Tasks</h1>
                <p className="text-[var(--color-text-muted)]">
                    {completedTasks.length} tasks completed by {user?.name || "you"}
                </p>
            </header>

            {completedTasks.length === 0 ? (
                <div className="card p-8 text-center">
                    <p className="text-[var(--color-text-muted)]">No completed tasks yet. Start checking things off your list!</p>
                </div>
            ) : (
                <div className="space-y-8">
                    {Object.entries(groupedTasks).map(([date, tasks]) => (
                        <section key={date}>
                            <h2 className="font-display text-lg font-semibold mb-3 text-[var(--color-text-muted)]">
                                {date}
                            </h2>
                            <div className="space-y-2">
                                {tasks.map(task => (
                                    <div key={task.id} className="card p-4 flex items-center gap-3">
                                        <span className="text-green-500 text-xl">✓</span>
                                        <div className="flex-1">
                                            <span className="font-medium">{task.title}</span>
                                            {task.description && (
                                                <p className="text-sm text-[var(--color-text-muted)]">{task.description}</p>
                                            )}
                                        </div>
                                        <span className={`pill ${getTypeColor(task.type)}`}>{task.type}</span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            )}

            {/* Stats Summary */}
            {completedTasks.length > 0 && (
                <div className="mt-8 card p-6">
                    <h3 className="font-display text-lg font-semibold mb-4">Summary</h3>
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <div>
                            <p className="text-2xl font-bold text-[var(--color-primary)]">
                                {completedTasks.filter(t => t.type.toLowerCase() === "work").length}
                            </p>
                            <p className="text-sm text-[var(--color-text-muted)]">Work</p>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-green-500">
                                {completedTasks.filter(t => t.type.toLowerCase() === "personal").length}
                            </p>
                            <p className="text-sm text-[var(--color-text-muted)]">Personal</p>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-purple-500">
                                {completedTasks.filter(t => t.type.toLowerCase() === "aspirational").length}
                            </p>
                            <p className="text-sm text-[var(--color-text-muted)]">Aspirational</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

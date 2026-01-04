"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";

interface Message {
    role: "user" | "assistant";
    content: string;
    taskCreated?: { id: string; title: string; type: string };
    pendingGoal?: PendingGoal;
    requiresConfirmation?: boolean;
    suggestedSubtasks?: string[];
    requiresSubtaskChoice?: boolean;
}

interface PendingGoal {
    goal_title: string;
    goal_type: string;
    is_recurring?: boolean;
    tasks: { title: string; deadline: string }[];
    summary?: string;
}

interface Task {
    id: string;
    title: string;
    type: string;
}

interface PlanContent {
    top_5: { task_id: string; justification: string; slot_time?: string }[];
    message: string;
}

interface ChatClientProps {
    userName: string;
    tasks: Task[];
    planContent: PlanContent | null;
}

// Quick action suggestions
const QUICK_ACTIONS = [
    { label: "📋 Add a task", prompt: "add task: " },
    { label: "📊 My progress", prompt: "How am I doing on my goals?" },
    { label: "💡 Motivate me", prompt: "Give me a motivational boost" },
    { label: "🎯 Prioritize", prompt: "Help me prioritize my tasks" },
];

export default function ChatClient({ userName, tasks, planContent }: ChatClientProps) {
    const router = useRouter();
    const [messages, setMessages] = useState<Message[]>([
        {
            role: "assistant",
            content: `Hey ${userName.split(" ")[0]}! 👋 I'm **Mariner**, your planning coach.\n\nI can help you:\n- 📋 Add tasks (say "add task: buy groceries")\n- 🎯 Prioritize your day\n- 💡 Stay motivated\n\nWhat's on your mind?`,
        },
    ]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSubmit = async (e: React.FormEvent, action?: "confirm" | "cancel", pendingGoalData?: PendingGoal) => {
        e.preventDefault();

        // Handle cancel action
        if (action === "cancel") {
            setMessages((prev) => [
                ...prev,
                { role: "assistant", content: "No problem! Let me know if you'd like to try a different goal or task." },
            ]);
            return;
        }

        const userMessage = action === "confirm" ? "Yes, create this plan!" : input.trim();
        if (!userMessage || isLoading) return;

        if (!action) {
            setInput("");
            setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
        }
        setIsLoading(true);

        try {
            const requestBody: Record<string, unknown> = {
                message: userMessage,
                history: messages.map(m => ({ role: m.role, content: m.content })),
            };

            // If confirming a pending goal, include it in the request
            if (action === "confirm" && pendingGoalData) {
                requestBody.action = "confirm";
                requestBody.pendingGoal = pendingGoalData;
            }

            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            const data = await response.json();

            const newMessage: Message = {
                role: "assistant",
                content: data.reply,
            };

            if (data.taskCreated) {
                newMessage.taskCreated = data.taskCreated;
                setTimeout(() => router.refresh(), 1000);
            }

            if (data.goalCreated) {
                setTimeout(() => router.refresh(), 1000);
            }

            // Store pending goal for confirmation buttons
            if (data.pendingGoal && data.requiresConfirmation) {
                newMessage.pendingGoal = data.pendingGoal;
                newMessage.requiresConfirmation = true;
            }

            // Store subtask suggestions for action buttons
            if (data.suggestedSubtasks && data.requiresSubtaskChoice) {
                newMessage.suggestedSubtasks = data.suggestedSubtasks;
                newMessage.requiresSubtaskChoice = true;
            }

            setMessages((prev) => [...prev, newMessage]);
        } catch (error) {
            console.error("Chat error:", error);
            setMessages((prev) => [
                ...prev,
                { role: "assistant", content: "Sorry, I had trouble processing that. Please try again." },
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleQuickAction = (prompt: string) => {
        setInput(prompt);
        // Focus the input
        document.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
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
        <div className="h-screen flex">
            {/* Sidebar - Plan Preview */}
            <aside className="w-80 bg-[var(--color-surface)] border-r border-[var(--color-border)] p-4 flex flex-col">
                <Link href="/dashboard" className="btn btn-secondary text-sm mb-4 text-center">
                    ← Back to Dashboard
                </Link>

                <h2 className="font-display text-lg font-semibold mb-3">Today&apos;s Plan</h2>

                {planContent && planContent.top_5 ? (
                    <div className="space-y-2 flex-1 overflow-y-auto">
                        {planContent.top_5.map((item, index) => {
                            const task = tasks.find((t) => t.id === item.task_id);
                            if (!task) return null;
                            return (
                                <div key={task.id} className="card p-3 text-sm">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs text-[var(--color-text-muted)]">{item.slot_time || `#${index + 1}`}</span>
                                        <span className={`pill text-xs ${getTypeColor(task.type)}`}>{task.type}</span>
                                    </div>
                                    <p className="font-medium">{task.title}</p>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <p className="text-sm text-[var(--color-text-muted)]">No plan generated yet.</p>
                )}
            </aside>

            {/* Main Chat Area */}
            <main className="flex-1 flex flex-col bg-[var(--color-bg)]">
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {messages.map((msg, index) => (
                        <div
                            key={index}
                            className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                            {/* Avatar for assistant */}
                            {msg.role === "assistant" && (
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary-dark)] flex items-center justify-center text-white text-lg flex-shrink-0">
                                    🧭
                                </div>
                            )}

                            <div className={`max-w-[70%] ${msg.role === "user" ? "order-first" : ""}`}>
                                <div
                                    className={`rounded-2xl px-4 py-3 ${msg.role === "user"
                                        ? "bg-[var(--color-primary)] text-white"
                                        : "card shadow-sm"
                                        }`}
                                >
                                    {msg.role === "assistant" ? (
                                        <div className="prose prose-sm max-w-none dark:prose-invert">
                                            <ReactMarkdown
                                                components={{
                                                    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                                                    ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                                                    ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                                                    li: ({ children }) => <li className="text-sm">{children}</li>,
                                                    strong: ({ children }) => <strong className="font-semibold text-[var(--color-text)]">{children}</strong>,
                                                    em: ({ children }) => <em className="italic">{children}</em>,
                                                    code: ({ children }) => <code className="bg-[var(--color-elevated)] px-1 py-0.5 rounded text-sm">{children}</code>,
                                                }}
                                            >
                                                {msg.content}
                                            </ReactMarkdown>
                                        </div>
                                    ) : (
                                        <p className="whitespace-pre-wrap">{msg.content}</p>
                                    )}
                                </div>

                                {/* Task Created Notification */}
                                {msg.taskCreated && (
                                    <div className="mt-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl flex items-center gap-2 animate-fade-up">
                                        <span className="text-green-600 text-lg">✓</span>
                                        <div className="flex-1">
                                            <p className="text-sm font-medium text-green-800 dark:text-green-200">Task Added</p>
                                            <p className="text-xs text-green-600 dark:text-green-400">{msg.taskCreated.title}</p>
                                        </div>
                                        <span className={`pill text-xs ${getTypeColor(msg.taskCreated.type)}`}>
                                            {msg.taskCreated.type}
                                        </span>
                                    </div>
                                )}

                                {/* Goal Confirmation Buttons */}
                                {msg.requiresConfirmation && msg.pendingGoal && (
                                    <div className="mt-3 flex gap-2 animate-fade-up">
                                        <button
                                            onClick={(e) => handleSubmit(e, "confirm", msg.pendingGoal)}
                                            disabled={isLoading}
                                            className="btn btn-primary text-sm py-2 px-4"
                                        >
                                            ✅ Create Plan
                                        </button>
                                        <button
                                            onClick={(e) => handleSubmit(e, "cancel")}
                                            disabled={isLoading}
                                            className="btn btn-secondary text-sm py-2 px-4"
                                        >
                                            ❌ Cancel
                                        </button>
                                    </div>
                                )}

                                {/* Subtask Choice Buttons */}
                                {msg.requiresSubtaskChoice && msg.suggestedSubtasks && (
                                    <div className="mt-3 flex flex-wrap gap-2 animate-fade-up">
                                        <button
                                            onClick={async () => {
                                                setIsLoading(true);
                                                try {
                                                    // First create a goal from the user's original message
                                                    const goalTitle = messages[messages.length - 2]?.content || "New Goal";
                                                    const goalRes = await fetch("/api/goals", {
                                                        method: "POST",
                                                        headers: { "Content-Type": "application/json" },
                                                        body: JSON.stringify({
                                                            title: goalTitle,
                                                            type: "Personal",
                                                            description: `Created from chat: ${goalTitle}`,
                                                        }),
                                                    });
                                                    const goalData = await goalRes.json();
                                                    const goalId = goalData.goal?.id;

                                                    // Create all subtasks linked to the goal
                                                    for (const subtask of msg.suggestedSubtasks!) {
                                                        await fetch("/api/tasks", {
                                                            method: "POST",
                                                            headers: { "Content-Type": "application/json" },
                                                            body: JSON.stringify({
                                                                title: subtask,
                                                                type: "Personal",
                                                                priority: "medium",
                                                                goalId: goalId,
                                                            }),
                                                        });
                                                    }
                                                    setMessages((prev) => [
                                                        ...prev,
                                                        { role: "assistant", content: `🎉 **Goal Created: ${goalTitle}**\n\n✅ ${msg.suggestedSubtasks!.length} tasks have been added to your goal. Check your Goals page to track progress!` },
                                                    ]);
                                                    router.refresh();
                                                } catch (error) {
                                                    console.error("Error creating goal with subtasks:", error);
                                                    setMessages((prev) => [
                                                        ...prev,
                                                        { role: "assistant", content: "Sorry, I had trouble creating the goal. Please try again." },
                                                    ]);
                                                } finally {
                                                    setIsLoading(false);
                                                }
                                            }}
                                            disabled={isLoading}
                                            className="btn btn-primary text-sm py-2 px-4"
                                        >
                                            ✅ Create Goal with Tasks
                                        </button>
                                        <button
                                            onClick={(e) => handleSubmit(e, "cancel")}
                                            disabled={isLoading}
                                            className="btn btn-secondary text-sm py-2 px-4"
                                        >
                                            ⏭️ Skip
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Avatar for user */}
                            {msg.role === "user" && (
                                <div className="w-10 h-10 rounded-full bg-[var(--color-elevated)] border-2 border-[var(--color-border)] flex items-center justify-center text-lg flex-shrink-0">
                                    👤
                                </div>
                            )}
                        </div>
                    ))}

                    {/* Loading Animation */}
                    {isLoading && (
                        <div className="flex gap-3 justify-start">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary-dark)] flex items-center justify-center text-white text-lg flex-shrink-0">
                                🧭
                            </div>
                            <div className="card px-4 py-3 shadow-sm">
                                <div className="flex gap-1.5">
                                    <span className="w-2 h-2 bg-[var(--color-text-muted)] rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                                    <span className="w-2 h-2 bg-[var(--color-text-muted)] rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                                    <span className="w-2 h-2 bg-[var(--color-text-muted)] rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Quick Actions */}
                {messages.length <= 2 && (
                    <div className="px-6 pb-2">
                        <div className="flex flex-wrap gap-2">
                            {QUICK_ACTIONS.map((action) => (
                                <button
                                    key={action.label}
                                    onClick={() => handleQuickAction(action.prompt)}
                                    className="px-3 py-1.5 text-sm bg-[var(--color-elevated)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] rounded-full transition-colors"
                                >
                                    {action.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Input */}
                <form onSubmit={handleSubmit} className="border-t border-[var(--color-border)] p-4 bg-[var(--color-surface)]">
                    <div className="flex gap-3">
                        <input
                            type="text"
                            className="input flex-1"
                            placeholder="Type a message or 'add task: ...' to create a task"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={isLoading}
                        />
                        <button
                            type="submit"
                            className="btn btn-primary px-6"
                            disabled={isLoading || !input.trim()}
                        >
                            {isLoading ? "..." : "Send"}
                        </button>
                    </div>
                </form>
            </main>
        </div>
    );
}

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface Task {
    id: string;
    title: string;
    type: string;
}

interface PlanContent {
    top_5: { task_id: string }[];
    message: string;
}

interface Notification {
    id: string;
    timestamp: string;
    recipient: string;
    method: string;
    content: string;
}

interface ShareClientProps {
    userName: string;
    tasks: Task[];
    planContent: PlanContent | null;
}

const mockRecipients = [
    { name: "My Wife", phone: "+1-555-0101", email: "wife@example.com" },
    { name: "Accountability Partner", phone: "+1-555-0102", email: "partner@example.com" },
    { name: "My Manager", phone: "+1-555-0103", email: "manager@example.com" },
];

export default function ShareClient({ userName, tasks, planContent }: ShareClientProps) {
    const [selectedRecipient, setSelectedRecipient] = useState<string>("");
    const [method, setMethod] = useState<"sms" | "email">("sms");
    const [customMessage, setCustomMessage] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [sentNotification, setSentNotification] = useState<Notification | null>(null);
    const [notificationLog, setNotificationLog] = useState<Notification[]>([]);

    useEffect(() => {
        fetchNotificationLog();
    }, []);

    const fetchNotificationLog = async () => {
        try {
            const response = await fetch("/api/share");
            const data = await response.json();
            setNotificationLog(data.notifications || []);
        } catch (error) {
            console.error("Failed to fetch notification log:", error);
        }
    };

    const handleShare = async () => {
        if (!selectedRecipient) return;
        setIsSending(true);

        try {
            const response = await fetch("/api/share", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    recipient: selectedRecipient,
                    method,
                    message: customMessage,
                }),
            });

            const data = await response.json();
            if (data.success) {
                setSentNotification(data.notification);
                fetchNotificationLog();
            }
        } catch (error) {
            console.error("Failed to share:", error);
        } finally {
            setIsSending(false);
        }
    };

    // Build preview text
    const taskList = planContent?.top_5
        ? planContent.top_5
            .map((item, index) => {
                const task = tasks.find((t) => t.id === item.task_id);
                return task ? `${index + 1}. ${task.title}` : null;
            })
            .filter(Boolean)
        : tasks.slice(0, 5).map((t, i) => `${i + 1}. ${t.title}`);

    return (
        <div className="min-h-screen p-6 max-w-4xl mx-auto">
            <div className="mb-6">
                <Link href="/dashboard" className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
                    ← Back to Dashboard
                </Link>
            </div>

            <header className="mb-8">
                <h1 className="font-display text-2xl font-bold">Share Your Plan</h1>
                <p className="text-[var(--color-text-muted)]">
                    Send your Top 5 to an accountability partner
                </p>
            </header>

            <div className="grid md:grid-cols-2 gap-6">
                {/* Share Form */}
                <div className="card p-6">
                    <h2 className="font-display text-lg font-semibold mb-4">Send To</h2>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-2">Recipient</label>
                            <select
                                className="input"
                                value={selectedRecipient}
                                onChange={(e) => setSelectedRecipient(e.target.value)}
                            >
                                <option value="">Select a recipient...</option>
                                {mockRecipients.map((r) => (
                                    <option key={r.name} value={method === "sms" ? r.phone : r.email}>
                                        {r.name} ({method === "sms" ? r.phone : r.email})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Method</label>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => { setMethod("sms"); setSelectedRecipient(""); }}
                                    className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium ${method === "sms" ? "bg-[var(--color-primary)] text-white" : "bg-[var(--color-elevated)]"
                                        }`}
                                >
                                    📱 SMS
                                </button>
                                <button
                                    onClick={() => { setMethod("email"); setSelectedRecipient(""); }}
                                    className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium ${method === "email" ? "bg-[var(--color-primary)] text-white" : "bg-[var(--color-elevated)]"
                                        }`}
                                >
                                    ✉️ Email
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-2">Add a Note (optional)</label>
                            <textarea
                                className="input min-h-[80px] resize-none"
                                placeholder="E.g., Hold me accountable today!"
                                value={customMessage}
                                onChange={(e) => setCustomMessage(e.target.value)}
                            />
                        </div>

                        <button
                            onClick={handleShare}
                            disabled={!selectedRecipient || isSending}
                            className="btn btn-primary w-full"
                        >
                            {isSending ? "Sending..." : `Share via ${method.toUpperCase()}`}
                        </button>
                    </div>
                </div>

                {/* Preview */}
                <div className="card p-6">
                    <h2 className="font-display text-lg font-semibold mb-4">Preview</h2>
                    <div className="bg-[var(--color-elevated)] rounded-lg p-4 font-mono text-sm whitespace-pre-wrap">
                        📋 {userName}&apos;s Top 5 for Today:{"\n\n"}
                        {taskList.join("\n")}
                        {customMessage && `\n\n💬 Note: ${customMessage}`}
                        {"\n\n"}— Sent via Mariner
                    </div>
                </div>
            </div>

            {/* Sent Confirmation */}
            {sentNotification && (
                <div className="mt-6 card p-4 bg-green-50 border-green-200">
                    <p className="text-green-700 font-medium">
                        ✅ {method.toUpperCase()} sent to {sentNotification.recipient} (simulated)
                    </p>
                </div>
            )}

            {/* Notification Log */}
            <section className="mt-8">
                <h2 className="font-display text-lg font-semibold mb-4">Notification Log</h2>
                {notificationLog.length > 0 ? (
                    <div className="space-y-2">
                        {notificationLog.slice().reverse().slice(0, 5).map((n) => (
                            <div key={n.id} className="card p-3 text-sm">
                                <div className="flex justify-between items-start">
                                    <span className="font-medium">{n.method.toUpperCase()} → {n.recipient}</span>
                                    <span className="text-[var(--color-text-muted)]">
                                        {new Date(n.timestamp).toLocaleTimeString()}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-[var(--color-text-muted)]">No notifications sent yet.</p>
                )}
            </section>
        </div>
    );
}

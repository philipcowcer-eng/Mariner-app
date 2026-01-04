"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface UserSettings {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    bio: string | null;
}

interface NotificationPreferences {
    emailEnabled: boolean;
    dailyEmailTime: string;
    smsEnabled: boolean;
    dailySummary: boolean;
    deadlineReminders: boolean;
    weeklySummary: boolean;
}

export default function SettingsPage() {
    const router = useRouter();
    const [user, setUser] = useState<UserSettings | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        phone: "",
        bio: "",
        // Notification settings
        emailEnabled: true,
        dailyEmailTime: "07:00",
        smsEnabled: false,
        dailySummary: true,
        deadlineReminders: true,
        weeklySummary: false,
    });

    useEffect(() => {
        fetchSettings();
    }, []);

    const fetchSettings = async () => {
        try {
            // Fetch user profile
            const profileResponse = await fetch("/api/settings");
            // Fetch notification params
            const notifResponse = await fetch("/api/notifications/preferences");

            if (profileResponse.ok) {
                const profileData = await profileResponse.json();
                const notifData = notifResponse.ok ? await notifResponse.json() : { preferences: {} };
                const prefs = notifData.preferences || {};

                setUser(profileData.user);
                setFormData({
                    name: profileData.user.name || "",
                    email: profileData.user.email || "",
                    phone: profileData.user.phone || "",
                    bio: profileData.user.bio || "",
                    emailEnabled: prefs.emailEnabled ?? true,
                    dailyEmailTime: prefs.dailyEmailTime || "07:00",
                    smsEnabled: prefs.smsEnabled ?? false,
                    dailySummary: prefs.dailySummary ?? true,
                    deadlineReminders: prefs.deadlineReminders ?? true,
                    weeklySummary: prefs.weeklySummary ?? false,
                });
            } else if (profileResponse.status === 401) {
                router.push("/login");
            }
        } catch (error) {
            console.error("Failed to fetch settings:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setMessage(null);

        try {
            // Save profile
            const profileRes = await fetch("/api/settings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formData.name,
                    email: formData.email,
                    phone: formData.phone,
                    bio: formData.bio,
                }),
            });

            // Save notifications
            const notifRes = await fetch("/api/notifications/preferences", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    emailEnabled: formData.emailEnabled,
                    dailyEmailTime: formData.dailyEmailTime,
                    smsEnabled: formData.smsEnabled,
                    dailySummary: formData.dailySummary,
                    deadlineReminders: formData.deadlineReminders,
                    weeklySummary: formData.weeklySummary,
                }),
            });

            if (profileRes.ok && notifRes.ok) {
                setMessage({ type: "success", text: "Settings saved successfully!" });
                router.refresh();
            } else {
                setMessage({ type: "error", text: "Failed to save settings. Please try again." });
            }
        } catch (error) {
            console.error("Save error:", error);
            setMessage({ type: "error", text: "An unexpected error occurred." });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteAccount = async () => {
        setIsDeleting(true);

        try {
            const response = await fetch("/api/settings", {
                method: "DELETE",
            });

            if (response.ok) {
                router.push("/login");
            } else {
                const data = await response.json();
                setMessage({ type: "error", text: data.error || "Failed to delete account" });
                setShowDeleteConfirm(false);
            }
        } catch (error) {
            console.error("Failed to delete account:", error);
            setMessage({ type: "error", text: "An error occurred. Please try again." });
        } finally {
            setIsDeleting(false);
        }
    };

    const handleAnalyzeBio = async () => {
        if (!formData.bio || formData.bio.trim().length < 10) {
            setMessage({ type: "error", text: "Please provide a more detailed bio to generate goals." });
            return;
        }

        setIsAnalyzing(true);
        setMessage(null);

        try {
            // First save the bio if it changed
            if (formData.bio !== user?.bio) {
                await fetch("/api/settings", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ bio: formData.bio }),
                });
            }

            // Then generate goals
            const response = await fetch("/api/goals/generate", {
                method: "POST",
            });

            const data = await response.json();

            if (response.ok) {
                setMessage({
                    type: "success",
                    text: `AI generated ${data.goals?.length || 0} goals with ${data.totalTasks || 0} tasks! View them on your dashboard.`,
                });
            } else {
                setMessage({ type: "error", text: data.error || "Failed to analyze bio" });
            }
        } catch (error) {
            console.error("Failed to analyze bio:", error);
            setMessage({ type: "error", text: "Failed to connect to AI. Please try again." });
        } finally {
            setIsAnalyzing(false);
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-[var(--color-text-muted)]">Loading settings...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen p-6 max-w-2xl mx-auto">
            {/* Header */}
            <header className="flex justify-between items-center mb-8">
                <div className="flex items-center gap-4">
                    <Link
                        href="/dashboard"
                        className="p-2 rounded-lg hover:bg-[var(--color-elevated)] transition-colors"
                        aria-label="Back to Dashboard"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 12H5M12 19l-7-7 7-7" />
                        </svg>
                    </Link>
                    <h1 className="font-display text-2xl font-bold">Account Settings</h1>
                </div>
            </header>

            {/* Success/Error Message */}
            {message && (
                <div className={`mb-6 p-4 rounded-lg ${message.type === "success"
                    ? "bg-green-50 border border-green-200 text-green-700"
                    : "bg-red-50 border border-red-200 text-red-700"
                    }`}>
                    {message.text}
                </div>
            )}

            {/* Settings Form */}
            <form onSubmit={handleSave} className="space-y-6">
                <div className="card p-6">
                    <h2 className="font-display text-lg font-semibold mb-4">Profile Information</h2>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">Name</label>
                            <input
                                type="text"
                                className="input"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Your name"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-1">Email</label>
                            <input
                                type="email"
                                className="input"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                placeholder="you@example.com"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-1">Phone</label>
                            <input
                                type="tel"
                                className="input"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                placeholder="+1 555 000 0000"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-1">
                                Bio <span className="text-[var(--color-text-muted)]">(helps the AI understand you)</span>
                            </label>
                            <textarea
                                className="input min-h-[120px] resize-none"
                                value={formData.bio}
                                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                                placeholder="Tell us about yourself, your goals, and what matters to you..."
                            />
                        </div>
                    </div>
                </div>

                {/* Notification Settings */}
                <div className="card p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                        <h2 className="font-display text-lg font-semibold">Notifications</h2>
                    </div>

                    <div className="space-y-6">
                        {/* Channels */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)]">
                                <div>
                                    <label className="font-medium block">Email Notifications</label>
                                    <p className="text-xs text-[var(--color-text-muted)]">Receive updates via email</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="sr-only peer"
                                        checked={formData.emailEnabled}
                                        onChange={(e) => setFormData({ ...formData, emailEnabled: e.target.checked })}
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[var(--color-primary)] rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--color-primary)]"></div>
                                </label>
                            </div>

                            <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] opacity-60">
                                <div>
                                    <label className="font-medium block">SMS Notifications <span className="text-[10px] uppercase bg-gray-200 dark:bg-gray-700 px-1.5 py-0.5 rounded ml-1">Beta</span></label>
                                    <p className="text-xs text-[var(--color-text-muted)]">Get text alerts (Coming soon)</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-not-allowed">
                                    <input
                                        type="checkbox"
                                        className="sr-only peer"
                                        checked={formData.smsEnabled}
                                        disabled
                                        onChange={(e) => setFormData({ ...formData, smsEnabled: e.target.checked })}
                                    />
                                    <div className="w-11 h-6 bg-gray-200 rounded-full peer dark:bg-gray-700 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5"></div>
                                </label>
                            </div>
                        </div>

                        {/* Settings */}
                        <div className="space-y-4 pt-4 border-t border-[var(--color-border)]">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <label className="font-medium">Daily Summary Time</label>
                                    <p className="text-xs text-[var(--color-text-muted)]">When to receive your daily plan</p>
                                </div>
                                <input
                                    type="time"
                                    className="input max-w-[150px]"
                                    value={formData.dailyEmailTime}
                                    onChange={(e) => setFormData({ ...formData, dailyEmailTime: e.target.value })}
                                />
                            </div>

                            <div className="space-y-3">
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="checkbox"
                                        checked={formData.dailySummary}
                                        onChange={(e) => setFormData({ ...formData, dailySummary: e.target.checked })}
                                    />
                                    <span>Send me a daily summary of my plan</span>
                                </label>

                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="checkbox"
                                        checked={formData.deadlineReminders}
                                        onChange={(e) => setFormData({ ...formData, deadlineReminders: e.target.checked })}
                                    />
                                    <span>Remind me about task deadlines</span>
                                </label>

                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="checkbox"
                                        checked={formData.weeklySummary}
                                        onChange={(e) => setFormData({ ...formData, weeklySummary: e.target.checked })}
                                    />
                                    <span>Receive weekly progress report</span>
                                </label>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Password Section - Placeholder for PoC */}
                <div className="card p-6">
                    <h2 className="font-display text-lg font-semibold mb-4">Security</h2>
                    <p className="text-[var(--color-text-muted)] text-sm mb-4">
                        Password management is not available in this PoC version. In a production environment,
                        you would be able to change your password here.
                    </p>
                    <button
                        type="button"
                        className="btn btn-secondary text-sm opacity-50 cursor-not-allowed"
                        disabled
                    >
                        Change Password
                    </button>
                </div>

                {/* AI Goals Section */}
                <div className="card p-6 border-[var(--color-primary)] bg-[var(--color-primary-muted)]">
                    <div className="flex items-center gap-2 mb-4">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                        </svg>
                        <h2 className="font-display text-lg font-semibold">AI Goal Generation</h2>
                    </div>
                    <p className="text-[var(--color-text-muted)] text-sm mb-4">
                        Let AI analyze your bio to identify goals and create actionable tasks.
                        The more detail you include in your bio about your aspirations, the better the AI can help you.
                    </p>
                    <button
                        type="button"
                        onClick={handleAnalyzeBio}
                        className="btn btn-primary text-sm flex items-center gap-2"
                        disabled={isAnalyzing || !formData.bio || formData.bio.trim().length < 10}
                    >
                        {isAnalyzing ? (
                            <>
                                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Analyzing with AI...
                            </>
                        ) : (
                            <>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                                </svg>
                                Analyze Bio & Generate Goals
                            </>
                        )}
                    </button>
                    {(!formData.bio || formData.bio.trim().length < 10) && (
                        <p className="text-xs text-[var(--color-text-muted)] mt-2">
                            Add more detail to your bio above to enable AI goal generation.
                        </p>
                    )}
                </div>

                {/* Save Button */}
                <button
                    type="submit"
                    className="btn btn-primary w-full"
                    disabled={isSaving}
                >
                    {isSaving ? "Saving..." : "Save Changes"}
                </button>
            </form>

            {/* Danger Zone */}
            <div className="card p-6 mt-8 border-red-200 bg-red-50/30">
                <h2 className="font-display text-lg font-semibold mb-2 text-red-700">Danger Zone</h2>
                <p className="text-sm text-[var(--color-text-muted)] mb-4">
                    Once you delete your account, there is no going back. All your data will be permanently removed.
                </p>

                {showDeleteConfirm ? (
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={handleDeleteAccount}
                            className="btn bg-red-600 text-white hover:bg-red-700"
                            disabled={isDeleting}
                        >
                            {isDeleting ? "Deleting..." : "Yes, Delete My Account"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowDeleteConfirm(false)}
                            className="btn btn-secondary"
                        >
                            Cancel
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="btn bg-red-100 text-red-700 hover:bg-red-200"
                    >
                        Delete Account
                    </button>
                )}
            </div>
        </div>
    );
}


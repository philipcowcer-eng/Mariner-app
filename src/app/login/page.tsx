"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function LoginPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [isSignUp, setIsSignUp] = useState(false);
    const [error, setError] = useState("");
    const [formData, setFormData] = useState({
        email: "",
        password: "",
        name: "",
        bio: "",
    });

    const handleCredentialsSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError("");

        try {
            if (isSignUp) {
                // Register new user
                const response = await fetch("/api/auth/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        email: formData.email,
                        password: formData.password,
                        name: formData.name,
                    }),
                });

                const data = await response.json();

                if (!response.ok) {
                    setError(data.error || "Failed to create account");
                    setIsLoading(false);
                    return;
                }

                // Update bio if provided
                if (formData.bio) {
                    await fetch("/api/user/profile", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ bio: formData.bio }),
                    }).catch(console.error);
                }
            }

            // Sign in with credentials
            const result = await signIn("credentials", {
                email: formData.email,
                password: formData.password,
                redirect: false,
            });

            if (result?.error) {
                setError(isSignUp ? "Account created but sign in failed" : "Invalid email or password");
                setIsLoading(false);
                return;
            }

            router.push("/dashboard");
            router.refresh();
        } catch (err) {
            console.error("Auth failed:", err);
            setError("Failed to connect. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setIsLoading(true);
        setError("");
        try {
            await signIn("google", { callbackUrl: "/dashboard" });
        } catch (err) {
            console.error("Google sign in failed:", err);
            setError("Failed to sign in with Google");
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4">
            <div className="card p-8 w-full max-w-md animate-fade-up">
                <div className="text-center mb-8">
                    <h1 className="font-display text-3xl font-bold text-[var(--color-text)]">
                        Welcome to Mariner
                    </h1>
                    <p className="text-[var(--color-text-muted)] mt-2">
                        Your AI-powered daily planner
                    </p>
                </div>

                {/* Google Sign In Button */}
                <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-surface-dim)] transition-colors disabled:opacity-50"
                >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    Continue with Google
                </button>

                <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-[var(--color-border)]"></div>
                    </div>
                    <div className="relative flex justify-center text-sm">
                        <span className="px-2 bg-[var(--color-surface)] text-[var(--color-text-muted)]">
                            Or continue with email
                        </span>
                    </div>
                </div>

                {/* Sign In / Sign Up Toggle */}
                <div className="flex mb-6 bg-[var(--color-surface-dim)] rounded-lg p-1">
                    <button
                        type="button"
                        onClick={() => { setIsSignUp(false); setError(""); }}
                        className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${!isSignUp
                            ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm"
                            : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                            }`}
                    >
                        Sign In
                    </button>
                    <button
                        type="button"
                        onClick={() => { setIsSignUp(true); setError(""); }}
                        className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${isSignUp
                            ? "bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm"
                            : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                            }`}
                    >
                        Sign Up
                    </button>
                </div>

                {error && (
                    <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm">
                        {error}
                    </div>
                )}

                <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                    {isSignUp && (
                        <div>
                            <label className="block text-sm font-medium mb-1">Name</label>
                            <input
                                type="text"
                                className="input"
                                value={formData.name}
                                onChange={(e) =>
                                    setFormData({ ...formData, name: e.target.value })
                                }
                                placeholder="Your name"
                                required
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-medium mb-1">Email</label>
                        <input
                            type="email"
                            className="input"
                            value={formData.email}
                            onChange={(e) =>
                                setFormData({ ...formData, email: e.target.value })
                            }
                            placeholder="you@example.com"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium mb-1">Password</label>
                        <input
                            type="password"
                            className="input"
                            value={formData.password}
                            onChange={(e) =>
                                setFormData({ ...formData, password: e.target.value })
                            }
                            placeholder={isSignUp ? "Min. 8 characters" : "Your password"}
                            required
                            minLength={isSignUp ? 8 : undefined}
                        />
                    </div>

                    {isSignUp && (
                        <div>
                            <label className="block text-sm font-medium mb-1">
                                Bio <span className="text-[var(--color-text-muted)]">(optional - helps AI understand you)</span>
                            </label>
                            <textarea
                                className="input min-h-[80px] resize-none"
                                value={formData.bio}
                                onChange={(e) =>
                                    setFormData({ ...formData, bio: e.target.value })
                                }
                                placeholder="Tell us about your goals..."
                            />
                        </div>
                    )}

                    <button
                        type="submit"
                        className="btn btn-primary w-full mt-6"
                        disabled={isLoading}
                    >
                        {isLoading
                            ? isSignUp ? "Creating account..." : "Signing in..."
                            : isSignUp ? "Create Account" : "Sign In"
                        }
                    </button>
                </form>

                <p className="text-center text-sm text-[var(--color-text-muted)] mt-4">
                    {isSignUp ? (
                        <>Already have an account?{" "}
                            <button
                                type="button"
                                onClick={() => { setIsSignUp(false); setError(""); }}
                                className="text-[var(--color-primary)] hover:underline font-medium"
                            >
                                Sign In
                            </button>
                        </>
                    ) : (
                        <>Don&apos;t have an account?{" "}
                            <button
                                type="button"
                                onClick={() => { setIsSignUp(true); setError(""); }}
                                className="text-[var(--color-primary)] hover:underline font-medium"
                            >
                                Sign Up
                            </button>
                        </>
                    )}
                </p>
            </div>
        </div>
    );
}

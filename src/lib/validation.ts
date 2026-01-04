import { z } from "zod";

// =============================================================================
// Input Sanitization
// =============================================================================

/**
 * Sanitize a string to prevent XSS attacks
 * Escapes HTML special characters
 */
export function sanitizeString(input: string): string {
    return input
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#x27;")
        .replace(/\//g, "&#x2F;");
}

/**
 * Sanitize an object's string values recursively
 */
export function sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(obj)) {
        if (typeof value === "string") {
            result[key] = sanitizeString(value);
        } else if (value && typeof value === "object" && !Array.isArray(value)) {
            result[key] = sanitizeObject(value as Record<string, unknown>);
        } else if (Array.isArray(value)) {
            result[key] = value.map(item =>
                typeof item === "string" ? sanitizeString(item) : item
            );
        } else {
            result[key] = value;
        }
    }

    return result as T;
}

// =============================================================================
// Common Validators
// =============================================================================

/** Safe string that gets sanitized */
export const safeString = z.string().transform(sanitizeString);

/** Email validator */
export const emailSchema = z.string().email("Invalid email address").max(255);

/** Password validator */
export const passwordSchema = z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password too long");

/** Name validator */
export const nameSchema = z
    .string()
    .min(1, "Name is required")
    .max(100, "Name too long")
    .transform(sanitizeString);

/** Optional bio */
export const bioSchema = z
    .string()
    .max(1000, "Bio too long")
    .optional()
    .transform(val => val ? sanitizeString(val) : val);

// =============================================================================
// API Route Schemas
// =============================================================================

/** Registration schema */
export const registerSchema = z.object({
    email: emailSchema,
    password: passwordSchema,
    name: nameSchema,
});

/** Sign in schema */
export const signInSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, "Password required"),
});

/** Task creation schema */
export const createTaskSchema = z.object({
    title: z
        .string()
        .min(1, "Title is required")
        .max(500, "Title too long")
        .transform(sanitizeString),
    type: z
        .enum(["Personal", "Work", "Aspirational"])
        .optional()
        .default("Personal"),
    priority: z
        .enum(["low", "medium", "high", "critical"])
        .optional()
        .default("medium"),
    deadline: z.string().datetime().optional().nullable(),
    description: z
        .string()
        .max(2000, "Description too long")
        .optional()
        .transform(val => val ? sanitizeString(val) : val),
    goalId: z.string().cuid().optional().nullable(),
});

/** Task update schema */
export const updateTaskSchema = z.object({
    title: z
        .string()
        .min(1, "Title is required")
        .max(500, "Title too long")
        .transform(sanitizeString)
        .optional(),
    status: z
        .enum(["pending", "done", "rescheduled", "dropped", "canceled"])
        .optional(),
    priority: z
        .enum(["low", "medium", "high", "critical"])
        .optional(),
    deadline: z.string().datetime().optional().nullable(),
    goalId: z.string().cuid().optional().nullable(),
});

/** Goal creation schema */
export const createGoalSchema = z.object({
    title: z
        .string()
        .min(1, "Title is required")
        .max(200, "Title too long")
        .transform(sanitizeString),
    type: z
        .enum(["Day", "Week", "Month", "Year"])
        .optional()
        .default("Week"),
    description: z
        .string()
        .max(2000, "Description too long")
        .optional()
        .transform(val => val ? sanitizeString(val) : val),
    startDate: z.string().datetime().optional().nullable(),
    targetDate: z.string().datetime().optional().nullable(),
});

/** Chat message schema */
export const chatMessageSchema = z.object({
    message: z
        .string()
        .min(1, "Message is required")
        .max(4000, "Message too long")
        .transform(sanitizeString),
    history: z
        .array(
            z.object({
                role: z.enum(["user", "assistant"]),
                content: z.string().max(10000),
            })
        )
        .optional()
        .default([]),
});

// =============================================================================
// Validation Helper
// =============================================================================

export type ValidationResult<T> =
    | { success: true; data: T }
    | { success: false; error: string };

/**
 * Validate and parse request body against a schema
 */
export async function validateBody<T>(
    request: Request,
    schema: z.ZodSchema<T>
): Promise<ValidationResult<T>> {
    try {
        const body = await request.json();
        const result = schema.safeParse(body);

        if (!result.success) {
            const firstError = result.error.issues[0];
            return {
                success: false,
                error: firstError?.message || "Validation failed",
            };
        }

        return { success: true, data: result.data };
    } catch {
        return { success: false, error: "Invalid JSON body" };
    }
}

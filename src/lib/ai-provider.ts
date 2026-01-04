import { GoogleGenerativeAI } from "@google/generative-ai";

// Initialize Gemini client
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
    console.warn("GEMINI_API_KEY not set - AI features will fail");
}

const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

// Use Gemini 2.5 Flash-Lite (free tier with substantial volume)
const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";

export interface ChatMessage {
    role: "user" | "model";
    content: string;
}

export interface AIResponse {
    content: string;
    tokenUsage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
}

/**
 * Generate a chat response using Gemini
 */
export async function chat(
    systemPrompt: string,
    messages: ChatMessage[],
    options?: { model?: string; maxTokens?: number }
): Promise<AIResponse> {
    if (!genAI) {
        throw new Error("Gemini API key not configured");
    }

    const model = genAI.getGenerativeModel({
        model: options?.model || DEFAULT_MODEL,
        systemInstruction: systemPrompt,
    });

    // Filter history to exclude the last message and ensure it starts with user
    let history = messages.slice(0, -1).map((msg) => ({
        role: msg.role === "user" ? "user" as const : "model" as const,
        parts: [{ text: msg.content }],
    }));

    // Gemini requires chat history to start with user role
    // Skip any leading model messages
    while (history.length > 0 && history[0].role === "model") {
        history = history.slice(1);
    }

    const chatSession = model.startChat({
        history: history,
        generationConfig: {
            maxOutputTokens: options?.maxTokens || 1024,
        },
    });

    const lastMessage = messages[messages.length - 1];
    const result = await chatSession.sendMessage(lastMessage.content);
    const response = await result.response;

    return {
        content: response.text(),
        tokenUsage: response.usageMetadata ? {
            promptTokens: response.usageMetadata.promptTokenCount || 0,
            completionTokens: response.usageMetadata.candidatesTokenCount || 0,
            totalTokens: response.usageMetadata.totalTokenCount || 0,
        } : undefined,
    };
}

/**
 * Generate structured JSON output using Gemini
 */
export async function generateJSON<T>(
    systemPrompt: string,
    userPrompt: string,
    options?: { model?: string; maxTokens?: number }
): Promise<T> {
    if (!genAI) {
        throw new Error("Gemini API key not configured");
    }

    const model = genAI.getGenerativeModel({
        model: options?.model || DEFAULT_MODEL,
        systemInstruction: systemPrompt,
        generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: options?.maxTokens || 2048,
        },
    });

    const result = await model.generateContent(userPrompt);
    const response = await result.response;
    const text = response.text();

    try {
        return JSON.parse(text) as T;
    } catch {
        // Try to extract JSON from the response
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]) as T;
        }
        throw new Error(`Failed to parse JSON response: ${text}`);
    }
}

/**
 * Simple text generation
 */
export async function generate(
    prompt: string,
    options?: { model?: string; systemPrompt?: string; maxTokens?: number }
): Promise<string> {
    if (!genAI) {
        throw new Error("Gemini API key not configured");
    }

    const model = genAI.getGenerativeModel({
        model: options?.model || DEFAULT_MODEL,
        systemInstruction: options?.systemPrompt,
        generationConfig: {
            maxOutputTokens: options?.maxTokens || 1024,
        },
    });

    const result = await model.generateContent(prompt);
    return result.response.text();
}

export const ai = {
    chat,
    generateJSON,
    generate,
};

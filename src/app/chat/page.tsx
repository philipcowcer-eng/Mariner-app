import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import ChatClient from "./ChatClient";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function ChatPage() {
    const userId = await getSessionUserId();

    if (!userId) {
        redirect("/login");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            tasks: {
                where: { status: "pending" },
                orderBy: { deadline: "asc" },
                take: 5,
            },
            plans: {
                where: { type: "daily" },
                orderBy: { date: "desc" },
                take: 1,
            },
        },
    });

    if (!user) {
        redirect("/login");
    }

    // Serialize for client
    const todaysPlan = user.plans[0];
    const planContent = todaysPlan ? JSON.parse(todaysPlan.content) : null;

    const serializedTasks = user.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
    }));

    return (
        <ChatClient
            userName={user.name || "User"}
            tasks={serializedTasks}
            planContent={planContent}
        />
    );
}

import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import ShareClient from "./ShareClient";
import { getSessionUserId } from "@/lib/auth-utils";

export default async function SharePage() {
    const userId = await getSessionUserId();

    if (!userId) {
        redirect("/login");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            tasks: {
                where: { status: "pending" },
            },
            plans: {
                orderBy: { date: "desc" },
                take: 1,
            },
        },
    });

    if (!user) {
        redirect("/login");
    }

    const todaysPlan = user.plans[0];
    const planContent = todaysPlan ? JSON.parse(todaysPlan.content) : null;

    const serializedTasks = user.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
    }));

    return (
        <ShareClient
            userName={user.name || "User"}
            tasks={serializedTasks}
            planContent={planContent}
        />
    );
}

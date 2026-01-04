
import { prisma } from './prisma';
import { sendEmail } from './email';

/**
 * Generates a summary for a specific user and sends it via email.
 */
export async function sendDailySummaryToUser(userId: string) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            notificationPreference: true,
            tasks: {
                where: {
                    status: { in: ['pending', 'inprogress'] }, // Assuming 'inprogress' might be a status, but schema defaults to 'pending'
                },
                orderBy: {
                    deadline: 'asc',
                },
                take: 5,
            },
            goals: {
                take: 3,
            }
        },
    });

    if (!user || !user.email) {
        console.warn(`User ${userId} not found or has no email.`);
        return false;
    }

    if (!user.notificationPreference?.emailEnabled) {
        console.log(`User ${userId} has email notifications disabled.`);
        return false;
    }

    // Build Email Content
    const taskList = user.tasks.map(t => {
        const deadline = t.deadline ? new Date(t.deadline).toLocaleDateString() : 'No deadline';
        return `<li><strong>${t.title}</strong> (${t.priority}) - Due: ${deadline}</li>`;
    }).join('');

    const goalList = user.goals.map(g => `<li>${g.title} (${g.progress}%)</li>`).join('');

    const html = `
    <h1>Hello, ${user.name}!</h1>
    <p>Here is your daily summary for Project Mariner.</p>
    
    <h2>Upcoming Tasks</h2>
    ${taskList ? `<ul>${taskList}</ul>` : '<p>No pending tasks! Great job.</p>'}
    
    <h2>Active Goals</h2>
    ${goalList ? `<ul>${goalList}</ul>` : '<p>No active goals defined.</p>'}
    
    <hr />
    <p><em>To change your notification settings, visit your <a href="http://localhost:3000/settings">Settings</a>.</em></p>
  `;

    const text = `
    Hello ${user.name},
    
    Here is your daily summary for Project Mariner.
    
    UPCOMING TASKS:
    ${user.tasks.map(t => `- ${t.title} (${t.priority})`).join('\n') || 'None'}
    
    ACTIVE GOALS:
    ${user.goals.map(g => `- ${g.title} (${g.progress}%)`).join('\n') || 'None'}
  `;

    // Send Email
    return await sendEmail({
        to: user.email,
        subject: `Your Daily Plan for ${new Date().toLocaleDateString()}`,
        html,
        text,
    });
}

/**
 * Triggers daily summaries for all users who have it enabled.
 * In a real app, this would check the current time against the user's preferred time.
 */
export async function processDailySummaries() {
    // Find all users with emailEnabled and dailySummary enabled
    // For checking time, we would need to be smarter, but here we just process all matching criteria.
    const preferences = await prisma.notificationPreference.findMany({
        where: {
            emailEnabled: true,
            dailySummary: true,
        },
        select: {
            userId: true,
        },
    });

    console.log(`Found ${preferences.length} users to notify.`);

    let sentCount = 0;
    for (const pref of preferences) {
        try {
            const sent = await sendDailySummaryToUser(pref.userId);
            if (sent) sentCount++;
        } catch (error) {
            console.error(`Failed to send summary to user ${pref.userId}:`, error);
        }
    }

    return { total: preferences.length, sent: sentCount };
}

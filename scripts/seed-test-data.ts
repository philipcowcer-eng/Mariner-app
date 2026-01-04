import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Creating test data for calendar verification...');

    // Get or create a test user
    let user = await prisma.user.findFirst();

    if (!user) {
        user = await prisma.user.create({
            data: {
                name: 'Test User',
                email: 'test@example.com',
            },
        });
        console.log('Created test user:', user.id);
    } else {
        console.log('Using existing user:', user.id);
    }

    const userId = user.id;

    // Clear existing test data
    await prisma.task.deleteMany({ where: { userId } });
    await prisma.goal.deleteMany({ where: { userId } });

    // Create Goals
    const fitnessGoal = await prisma.goal.create({
        data: {
            title: 'Q1 Fitness Goals',
            type: 'Month',
            description: 'Get back into shape after the holidays',
            startDate: new Date('2025-12-30'),
            targetDate: new Date('2026-01-31'),
            userId,
        },
    });

    const launchGoal = await prisma.goal.create({
        data: {
            title: 'Project Mariner Beta Launch',
            type: 'Week',
            description: 'Prepare for the beta launch of Mariner app',
            startDate: new Date('2025-12-30'),
            targetDate: new Date('2026-01-05'),
            userId,
        },
    });

    console.log('Created goals:', fitnessGoal.id, launchGoal.id);

    // Create Tasks - Current Week (Dec 30 - Jan 5)
    const currentWeekTasks = [
        // Dec 30 (Today - Tuesday)
        { title: 'Review PR feedback', deadline: new Date('2025-12-30T10:00:00'), priority: 'high', type: 'Work', goalId: launchGoal.id },
        { title: 'Morning run (3 miles)', deadline: new Date('2025-12-30T07:00:00'), priority: 'medium', type: 'Personal', goalId: fitnessGoal.id },

        // Dec 31 (Wednesday - New Years Eve)
        { title: 'Fix calendar visibility bug', deadline: new Date('2025-12-31T14:00:00'), priority: 'high', type: 'Work', goalId: launchGoal.id },
        { title: 'Prep NYE dinner', deadline: new Date('2025-12-31T16:00:00'), priority: 'medium', type: 'Personal' },

        // Jan 1 (Thursday - New Years Day)
        { title: 'Set 2026 resolutions', deadline: new Date('2026-01-01T10:00:00'), priority: 'medium', type: 'Aspirational' },

        // Jan 2 (Friday)
        { title: 'Deploy beta v0.9', deadline: new Date('2026-01-02T12:00:00'), priority: 'critical', type: 'Work', goalId: launchGoal.id },
        { title: 'Gym session (weights)', deadline: new Date('2026-01-02T18:00:00'), priority: 'medium', type: 'Personal', goalId: fitnessGoal.id },

        // Jan 3 (Saturday)
        { title: 'Test mobile responsiveness', deadline: new Date('2026-01-03T11:00:00'), priority: 'high', type: 'Work', goalId: launchGoal.id },
        { title: 'Meal prep for the week', deadline: new Date('2026-01-03T14:00:00'), priority: 'medium', type: 'Personal', goalId: fitnessGoal.id },

        // Jan 4 (Sunday)
        { title: 'Weekly review and planning', deadline: new Date('2026-01-04T10:00:00'), priority: 'medium', type: 'Personal' },

        // Jan 5 (Monday)  
        { title: 'Launch beta announcement', deadline: new Date('2026-01-05T09:00:00'), priority: 'critical', type: 'Work', goalId: launchGoal.id },
        { title: 'Morning yoga session', deadline: new Date('2026-01-05T07:00:00'), priority: 'low', type: 'Personal', goalId: fitnessGoal.id },
    ];

    // Next Week Tasks (Jan 6 - Jan 12)
    const nextWeekTasks = [
        // Jan 6 (Tuesday)
        { title: 'Collect beta feedback', deadline: new Date('2026-01-06T10:00:00'), priority: 'high', type: 'Work' },
        { title: 'Run 5K', deadline: new Date('2026-01-06T07:00:00'), priority: 'medium', type: 'Personal', goalId: fitnessGoal.id },

        // Jan 7 (Wednesday)
        { title: 'Sprint planning meeting', deadline: new Date('2026-01-07T09:00:00'), priority: 'medium', type: 'Work' },
        { title: 'Strength training', deadline: new Date('2026-01-07T18:00:00'), priority: 'medium', type: 'Personal', goalId: fitnessGoal.id },

        // Jan 8 (Thursday)
        { title: 'Fix critical bugs from beta', deadline: new Date('2026-01-08T12:00:00'), priority: 'critical', type: 'Work' },

        // Jan 9 (Friday)
        { title: 'Weekly standup', deadline: new Date('2026-01-09T10:00:00'), priority: 'medium', type: 'Work' },
        { title: 'HIIT workout', deadline: new Date('2026-01-09T18:00:00'), priority: 'medium', type: 'Personal', goalId: fitnessGoal.id },

        // Jan 10 (Saturday)
        { title: 'Long run (8 miles)', deadline: new Date('2026-01-10T08:00:00'), priority: 'high', type: 'Personal', goalId: fitnessGoal.id },
        { title: 'Clean and organize workspace', deadline: new Date('2026-01-10T14:00:00'), priority: 'low', type: 'Personal' },

        // Jan 11 (Sunday)
        { title: 'Rest day - active recovery', deadline: new Date('2026-01-11T10:00:00'), priority: 'low', type: 'Personal', goalId: fitnessGoal.id },

        // Jan 12 (Monday)
        { title: 'Prepare v1.0 roadmap', deadline: new Date('2026-01-12T11:00:00'), priority: 'high', type: 'Work' },
        { title: 'Morning swim', deadline: new Date('2026-01-12T07:00:00'), priority: 'medium', type: 'Personal', goalId: fitnessGoal.id },
    ];

    const allTasks = [...currentWeekTasks, ...nextWeekTasks];

    for (const task of allTasks) {
        await prisma.task.create({
            data: {
                title: task.title,
                deadline: task.deadline,
                priority: task.priority,
                type: task.type,
                status: 'pending',
                userId,
                goalId: task.goalId || null,
            },
        });
    }

    console.log(`Created ${allTasks.length} tasks`);
    console.log('Test data seeded successfully!');
    console.log('\n=== IMPORTANT ===');
    console.log('To view in browser, use cookie: userId=' + userId);
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());

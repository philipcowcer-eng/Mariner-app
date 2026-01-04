
import { NextResponse } from 'next/server';
import { processDailySummaries } from '@/lib/notifications';

export async function POST() {
    try {
        console.log('[API] Triggering daily summary process...');
        const result = await processDailySummaries();

        return NextResponse.json({
            success: true,
            message: 'Daily summary process completed',
            stats: result,
        });
    } catch (error) {
        console.error('[API] Daily summary failed:', error);
        return NextResponse.json(
            { success: false, error: 'Internal Server Error' },
            { status: 500 }
        );
    }
}

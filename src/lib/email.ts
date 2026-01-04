
/**
 * Email Service
 * 
 * This module handles sending emails. In development, it logs the email content
 * to the console. In production, this would integrate with a provider like Resend or SendGrid.
 */

interface EmailOptions {
    to: string;
    subject: string;
    html: string; // We'll use HTML for rich emails
    text?: string; // Fallback plain text
}

export async function sendEmail({ to, subject, html, text }: EmailOptions): Promise<boolean> {
    // TODO: Add real email provider integration here (e.g., Resend)
    // const resend = new Resend(process.env.RESEND_API_KEY);

    const isDev = process.env.NODE_ENV !== 'production';

    if (isDev) {
        console.log('--- MOCK EMAIL SEND ---');
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        console.log('--- HTML CONTENT ---');
        console.log(html);
        console.log('-----------------------');

        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 500));

        return true;
    }

    // Fallback for now until production provider is configured
    console.log(`[Email Service] Would send email to ${to} with subject "${subject}"`);
    return true;
}

import 'server-only';

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

/**
 * Sends through Resend's REST API when RESEND_API_KEY and EMAIL_FROM are set; otherwise logs the
 * email (development). Never throws: a booking must not fail because an email did.
 */
export async function sendEmail(email: Email): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('Email not sent: RESEND_API_KEY or EMAIL_FROM is not set', { subject: email.subject });
    } else {
      console.info(`[email] To: ${email.to}\nSubject: ${email.subject}\n\n${email.text}`);
    }
    return false;
  }
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error('Email send failed', { status: response.status, subject: email.subject });
      return false;
    }
    return true;
  } catch (error) {
    console.error('Email send failed', { message: error instanceof Error ? error.message : String(error) });
    return false;
  }
}

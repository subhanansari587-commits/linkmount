import nodemailer from 'nodemailer';

export interface SendOtpEmailResult {
  delivered: boolean;
  devFallback?: boolean;
}

/**
 * Sends a 6-digit verification OTP to the user's email address via configured SMTP.
 * Falls back to console logging only in non-production environments when SMTP is unset.
 */
export async function sendOtpEmail(
  toEmail: string,
  otp: string
): Promise<SendOtpEmailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || '587');
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from =
    process.env.SMTP_FROM?.trim() ||
    (user ? `"High Profile Cards - F2 Fintech" <${user}>` : 'no-reply@f2fintech.com');

  if (!host || !user || !pass) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[DEV EMAIL OTP] To: ${toEmail} | OTP: ${otp}`);
      return { delivered: true, devFallback: true };
    }
    throw new Error(
      'Email SMTP is not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASS.'
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff;">
      <div style="margin-bottom: 16px;">
        <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background: #eef2ff; color: #4338ca; font-size: 11px; font-weight: 700;">
          F2 FINTECH • HIGH PROFILE CARDS
        </span>
      </div>
      <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 20px;">Verify your email address</h2>
      <p style="margin: 0 0 20px; color: #475569; font-size: 14px; line-height: 1.5;">
        Use the one-time verification code below to sign in or create your High Profile Card account. This code expires in <strong>10 minutes</strong>.
      </p>
      <div style="text-align: center; padding: 18px; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 12px; margin-bottom: 20px;">
        <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f172a; font-family: monospace;">
          ${otp}
        </span>
      </div>
      <p style="margin: 0; color: #94a3b8; font-size: 12px;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: `${otp} is your High Profile Cards verification code`,
    text: `Your High Profile Cards (F2 Fintech) verification code is: ${otp}. It expires in 10 minutes.`,
    html,
  });

  return { delivered: true };
}

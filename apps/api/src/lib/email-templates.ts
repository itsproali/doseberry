import type { EmailMessage } from './mailer';

/**
 * Transactional emails. Plain and short, in the brand colour. They never include pet or
 * medication details (PRD §14). Every message has a text part for clients without HTML.
 */

const BERRY = '#E8346E';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function layout(title: string, body: string): string {
  return `<!doctype html>
<html><body style="margin:0;background:#FFF7FA;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1C1424">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:20px;padding:32px">
<tr><td>
<p style="margin:0 0 24px;font-weight:700;font-size:18px;color:${BERRY}">Doseberry</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${escapeHtml(title)}</h1>
${body}
<p style="margin:32px 0 0;font-size:12px;color:#7A6E85">Didn’t expect this email? You can ignore it.</p>
</td></tr></table></td></tr></table>
</body></html>`;
}

const codeBlock = (code: string) =>
  `<p style="margin:24px 0;font-size:32px;font-weight:700;letter-spacing:8px;text-align:center;background:#FDE8EF;border-radius:14px;padding:16px">${code}</p>`;

const paragraph = (text: string) =>
  `<p style="margin:0 0 12px;font-size:16px;line-height:1.5">${text}</p>`;

export function verifyEmailMessage(to: string, code: string, ttlMinutes: number): EmailMessage {
  return {
    to,
    tag: 'verify-email',
    subject: `${code} is your Doseberry code`,
    text: `Your Doseberry verification code is ${code}. It works for ${ttlMinutes} minutes.`,
    html: layout(
      'Confirm your email',
      paragraph('Enter this code in Doseberry:') +
        codeBlock(code) +
        paragraph(`It works for ${ttlMinutes} minutes.`),
    ),
  };
}

export function resetPasswordMessage(to: string, code: string, ttlMinutes: number): EmailMessage {
  return {
    to,
    tag: 'reset-password',
    subject: `${code} is your Doseberry reset code`,
    text: `Your Doseberry password reset code is ${code}. It works for ${ttlMinutes} minutes. If you didn't ask to reset your password, ignore this email.`,
    html: layout(
      'Reset your password',
      paragraph('Enter this code in Doseberry to choose a new password:') +
        codeBlock(code) +
        paragraph(`It works for ${ttlMinutes} minutes.`),
    ),
  };
}

export function inviteMessage(input: {
  to: string;
  inviterEmail: string;
  householdName: string;
  link: string;
  ttlDays: number;
}): EmailMessage {
  const { to, inviterEmail, householdName, link, ttlDays } = input;
  return {
    to,
    tag: 'caregiver-invite',
    subject: `Help care for “${householdName}” on Doseberry`,
    text: `${inviterEmail} invited you to “${householdName}” on Doseberry, to see and log their pets' medication.\n\nOpen this link on your phone: ${link}\n\nOr in Doseberry, open Household → Join with a link and paste it. The link works once, for ${ttlDays} days.`,
    html: layout(
      `You’re invited to “${householdName}”`,
      paragraph(
        `${escapeHtml(inviterEmail)} invited you to help with their pets’ medication. You’ll see and log every pet in the household.`,
      ) +
        `<p style="margin:24px 0;text-align:center"><a href="${escapeHtml(link)}" style="display:inline-block;background:${BERRY};color:#FFFFFF;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px">Accept invite</a></p>` +
        paragraph(
          `Button not working? In Doseberry, open <b>Household → Join with a link</b> and paste:`,
        ) +
        `<p style="margin:0 0 12px;font-size:13px;word-break:break-all;color:#7A6E85">${escapeHtml(link)}</p>` +
        paragraph(`The link works once, for ${ttlDays} days.`),
    ),
  };
}

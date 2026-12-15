import { env } from 'cloudflare:workers';
import type { AdminDevice } from '@/lib/admin-device';

export async function sendAdminSetupEmail(to: string, url: string) {
  if (!env.EMAIL || !env.ADMIN_EMAIL_FROM) return { sent: false, senderEmail: '' };
  try {
    await env.EMAIL.send({ from: env.ADMIN_EMAIL_FROM, to, subject: 'Marcomm Portal: set or reset your password',
      text: 'Use this one-time link within 30 minutes to set your password:\n\n' + url +
        '\n\nIf you did not request this, ignore this message.' });
    return { sent: true, senderEmail: env.ADMIN_EMAIL_FROM };
  } catch { return { sent: false, senderEmail: env.ADMIN_EMAIL_FROM }; }
}

export async function sendAdminLoginAlert(email: string, device: AdminDevice, createdAt: number) {
  if (!env.EMAIL || !env.ADMIN_EMAIL_FROM) return { sent: false };
  try {
    await env.EMAIL.send({ from: env.ADMIN_EMAIL_FROM, to: email, subject: 'Marcomm Portal: admin sign-in',
      text: 'A sign-in to your admin account occurred at ' + new Date(createdAt).toISOString() +
        '. Device: ' + device.deviceType + ' / ' + device.browser + ' / ' + device.operatingSystem +
        '. If this was not you, contact your portal administrator.' });
    return { sent: true };
  } catch { return { sent: false }; }
}

const {SESClient, SendEmailCommand} = require('@aws-sdk/client-ses');
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function configuration(env = process.env) {
  if (env.PASSWORD_RESET_EMAIL_ENABLED !== 'true') throw new Error('Reset email is disabled');
  const origin = new URL(env.PASSWORD_RESET_ORIGIN || '');
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(v=>v.trim());
  if (origin.protocol !== 'https:' || origin.origin !== env.PASSWORD_RESET_ORIGIN || !allowed.includes(origin.origin)) throw new Error('Invalid reset origin');
  const from = String(env.AUTH_EMAIL_FROM || env.REMINDER_FROM_EMAIL || '').trim();
  if (!emailPattern.test(from) || /[\r\n]/.test(from)) throw new Error('Invalid reset sender');
  const provider = env.AUTH_EMAIL_PROVIDER || (env.RESEND_API_KEY ? 'resend' : 'ses');
  if (!['ses','resend'].includes(provider) || (provider === 'resend' && !env.RESEND_API_KEY)) throw new Error('Missing email provider configuration');
  return {origin: origin.origin, from, provider};
}
async function send({to, token}) {
  const {origin, from, provider} = configuration();
  if (!emailPattern.test(to) || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Invalid reset delivery');
  // Fragment never reaches access logs or HTTP Referrer; the browser removes it
  // before rendering, and only POSTs the credential to the same-origin API.
  const link = `${origin}/#reset-password=${token}`;
  const text = `A password reset was requested for your Creative Hub account.\n\nSet a new password: ${link}\n\nThis link expires in 15 minutes and works once. Your authenticator MFA is still required after reset. If you did not request this, ignore this email. Do not forward this link.`;
  if (provider === 'resend') {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: {Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type':'application/json'},
      body: JSON.stringify({from, to: [to], subject: 'Reset your Creative Hub password', text, tags: [{name:'category',value:'password_reset'}]})
    });
    // Never propagate/log provider bodies: they may contain the email or link.
    if (!response.ok) throw new Error('EmailDeliveryFailed');
    return;
  }
  const client = new SESClient({region: process.env.AWS_REGION || 'us-east-1', maxAttempts: 1});
  try {
    await client.send(new SendEmailCommand({Source: from, Destination: {ToAddresses:[to]},
      Message:{Subject:{Data:'Reset your Creative Hub password',Charset:'UTF-8'},Body:{Text:{Data:text,Charset:'UTF-8'}}}}), {abortSignal: AbortSignal.timeout(10000)});
  } finally {client.destroy();}
}
module.exports = {configuration, send};

import { env } from 'cloudflare:workers';
export function getDb(): D1Database { if (!env.DB) throw new Error('D1 DB is required.'); return env.DB; }
export function getAdminPasswordPepper() { const p = env.ADMIN_PASSWORD_PEPPER || ''; if (p.length < 32) throw new Error('ADMIN_PASSWORD_PEPPER must be at least 32 characters.'); return p; }
export function getTurnstileConfig() { return { enforce: env.TURNSTILE_ENFORCE === 'true', siteKey: env.TURNSTILE_SITE_KEY || '', secretKey: env.TURNSTILE_SECRET_KEY || '' }; }

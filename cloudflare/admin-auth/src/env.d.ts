declare namespace Cloudflare { interface Env {
  EMAIL_LINK_LOGIN?:string;
  ADMIN_AUDIT_RETENTION_DAYS?: string;
  PORTAL_BRIDGE_SECRET?: string;
  DB: D1Database; ASSETS: Fetcher; EMAIL?: SendEmail; ADMIN_PASSWORD_PEPPER: string;
  APP_ORIGIN: string; PORTAL_BRIDGE_HOST?: string; ADMIN_EMAIL_DOMAIN: string; ADMIN_EMAIL_FROM: string;
  ADMIN_WEBAUTHN_ALLOWED_ORIGINS: string; ADMIN_WEBAUTHN_RP_ID?: string;
  ADMIN_WEBAUTHN_ORIGIN?: string; TURNSTILE_ENFORCE?: string;
  TURNSTILE_SITE_KEY?: string; TURNSTILE_SECRET_KEY?: string;
} }

import { randomBytes, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

const [rawEmail, rawOrigin] = process.argv.slice(2);
const email = (rawEmail || '').trim().toLowerCase();
let origin;
try { const url = new URL(rawOrigin); if (url.protocol !== 'https:' || url.origin !== rawOrigin) throw new Error(); origin = url.origin; }
catch { console.error('Usage: node scripts/bootstrap.mjs admin@example.com https://portal.example.com'); process.exit(1); }
if (!/^[^\s@']+@[^\s@']+\.[^\s@']+$/.test(email)) { console.error('Invalid email.'); process.exit(1); }
const token = randomBytes(32).toString('base64url');
const hash = createHash('sha256').update(token).digest('hex');
const now = Date.now();
const sql = [
  "INSERT INTO admins (email,role,active,created_by,created_at) SELECT '" + email + "','super_admin',1,'bootstrap'," + now + " WHERE NOT EXISTS (SELECT 1 FROM admins);",
  "INSERT INTO admin_password_recovery_tokens (token_hash,email,expires_at,created_at) SELECT '" + hash + "',email," + (now + 1800000) + "," + now + " FROM admins WHERE email='" + email + "' AND created_by='bootstrap' AND password_hash IS NULL AND (SELECT COUNT(*) FROM admins)=1;"
].join('\n');
await mkdir('.local-secrets', { recursive: true, mode: 0o700 });
await writeFile('.local-secrets/bootstrap.sql', sql + '\n', { mode: 0o600, flag: 'wx' });
await writeFile('.local-secrets/setup-url.txt', origin + '/admin/reset#token=' + token + '\n', { mode: 0o600, flag: 'wx' });
console.log('Created .local-secrets/bootstrap.sql and setup-url.txt. Apply the SQL only to a new empty auth database; open the URL within 30 minutes.');

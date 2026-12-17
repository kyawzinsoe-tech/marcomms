"""Isolated SQLite regression checks; no production credentials or data."""
import pathlib, re, sqlite3
root=pathlib.Path(__file__).resolve().parents[1]
c=sqlite3.connect(':memory:')
c.executescript((root/'schema.sql').read_text())
c.executescript((root/'migrations/002_credential_versions.sql').read_text())
c.executescript((root/'migrations/003_passkey_challenge_versions.sql').read_text())
c.execute("INSERT INTO admins(email,role,active,created_by,created_at,mfa_enabled_at) VALUES ('test@example.test','super_admin',1,'test',1,1)")
s=(root/'src/lib/admin-auth.ts').read_text()
q=re.search("db.prepare\\('([^']*INSERT INTO admin_sessions[^']*)'\\)",s).group(1)
c.execute(q,('hash',9999,1,'desktop','browser','os',1,1,'test@example.test',0))
assert c.execute('SELECT count(*) FROM admin_sessions').fetchone()[0]==1
c.execute('UPDATE admins SET auth_version=1')
c.execute(q,('old-hash',9999,1,'desktop','browser','os',1,1,'test@example.test',0))
assert c.execute('SELECT count(*) FROM admin_sessions').fetchone()[0]==1
query=re.search("\\.prepare\\('([^']*SELECT s.email[^']*)'\\)",(root/'src/lib/rsvp-server.ts').read_text()).group(1)
assert c.execute(query,('hash',2,-9999)).fetchone() is None
assert c.execute('SELECT count(*) FROM admins').fetchone()[0]==1
print('Passed: version-bound session creation and revocation; schema/migration constraints')
# Recovery replacement must be bound to a currently valid MFA session.
r=(root/'src/app/api/admin/mfa/recovery/route.ts').read_text()
guard=re.search("liveSessionGuard='([^']+)'",r).group(1)
c.execute('UPDATE admins SET auth_version=0')
params=('hash','test@example.test',2,-9999)
assert c.execute('SELECT '+guard,params).fetchone()[0]==1
c.execute("INSERT INTO admin_mfa_recovery_codes(email,code_hash,created_at) VALUES ('test@example.test','old-hash',1)")
c.execute('DELETE FROM admin_mfa_recovery_codes WHERE email=? AND '+guard,('test@example.test',*params))
c.execute('INSERT INTO admin_mfa_recovery_codes(email,code_hash,created_at) SELECT ?,?,? WHERE '+guard,('test@example.test','new-hash',2,*params))
assert c.execute('SELECT code_hash FROM admin_mfa_recovery_codes').fetchall()==[('new-hash',)]
c.execute('UPDATE admins SET auth_version=2')
c.execute('DELETE FROM admin_mfa_recovery_codes WHERE email=? AND '+guard,('test@example.test',*params))
c.execute('INSERT INTO admin_mfa_recovery_codes(email,code_hash,created_at) SELECT ?,?,? WHERE '+guard,('test@example.test','stale-hash',3,*params))
assert c.execute('SELECT code_hash FROM admin_mfa_recovery_codes').fetchall()==[('new-hash',)]
print('Passed: recovery replacement invalidates old hashes; revoked sessions cannot replace codes')

# Pending passkey challenges cannot survive account credential-version changes.
w=(root/'src/lib/admin-webauthn.ts').read_text()
read_passkey=re.search(r'`(SELECT c.email,c.purpose,c.challenge.*?)`',w,re.S).group(1)
consume_passkey=re.search(r'`(DELETE FROM admin_webauthn_challenges\s+WHERE token_hash=.*?)`',w,re.S).group(1)
c.execute('UPDATE admins SET auth_version=0')
c.execute("INSERT INTO admin_webauthn_challenges VALUES ('passkey-hash','test@example.test','login','challenge',9999,1,0)")
args=('passkey-hash','test@example.test','login',2)
assert c.execute(read_passkey,args).fetchone() is not None
assert c.execute(read_passkey,('passkey-hash','other@example.test','login',2)).fetchone() is None
c.execute('UPDATE admins SET auth_version=1')
assert c.execute(read_passkey,args).fetchone() is None
assert c.execute(consume_passkey,args).fetchone() is None
c.execute('UPDATE admins SET auth_version=0')
assert c.execute(consume_passkey,args).fetchone() is not None
assert c.execute(consume_passkey,args).fetchone() is None
print('Passed: passkey challenges are account/version-bound and single-use')

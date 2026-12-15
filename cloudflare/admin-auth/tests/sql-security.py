"""Isolated SQLite regression checks; no production credentials or data."""
import pathlib, re, sqlite3
root=pathlib.Path(__file__).resolve().parents[1]
c=sqlite3.connect(':memory:')
c.executescript((root/'schema.sql').read_text())
c.executescript((root/'migrations/002_credential_versions.sql').read_text())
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

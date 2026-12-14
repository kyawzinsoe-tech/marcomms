const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Session = require('../models/Session');
const Grant = require('../models/AdminResetGrant');
const S = require('../utils/adminSecurity');
const {logAuditEvent} = require('../utils/auditLogger');

function authorized(body, env = process.env, now = Date.now()) {
  const token = env.ADMIN_PASSWORD_RESET_TOKEN;
  const expires = Date.parse(env.ADMIN_PASSWORD_RESET_EXPIRES_AT);
  const email = String(env.ADMIN_PASSWORD_RESET_EMAIL || '').trim().toLowerCase();
  return email === 'kyawzin.soe@kbzbank.com' &&
    typeof token === 'string' && /^[A-Za-z0-9_+\/=-]{32,256}$/.test(token) &&
    Number.isFinite(expires) && expires > now && expires <= now + 24 * 3600000 &&
    typeof body.resetToken === 'string' && body.resetToken.length <= 256 &&
    crypto.timingSafeEqual(Buffer.from(S.digest(token)), Buffer.from(S.digest(body.resetToken)));
}

exports.reset = async (req, res, next) => {
  const deny = () => res.status(401).json({error: 'Unable to reset password. Ask the portal owner for a new reset code.'});
  try {
    if (!authorized(req.body || {})) return deny();
    if (!S.strongPassword(req.body.password)) return res.status(400).json({error: 'Use at least 12 characters and no more than 72 UTF-8 bytes.'});
    const email = process.env.ADMIN_PASSWORD_RESET_EMAIL.trim().toLowerCase();
    const user = await User.findOne({email, role: 'super_admin'}).select('_id password');
    if (!user) return deny();
    const hash = await bcrypt.hash(req.body.password, 12);
    const transaction = await mongoose.startSession();
    try {
      await transaction.withTransaction(async () => {
        // The unique _id and transaction make concurrent/replayed resets fail
        // without changing the password or leaving old sessions authorized.
        await Grant.create([{_id: S.digest(process.env.ADMIN_PASSWORD_RESET_TOKEN)}], {session: transaction});
        const changed = await User.updateOne({_id: user._id, password: user.password, role: 'super_admin'}, {$set: {password: hash}, $inc: {credentialVersion: 1}}, {session: transaction});
        if (changed.modifiedCount !== 1) throw Object.assign(new Error('Recovery conflict'), {code: 11000});
        await Session.updateMany({userId: user._id}, {$set: {status: 'revoked', revokedAt: new Date()}}, {session: transaction});
      });
    } finally { await transaction.endSession(); }
    // Authenticator secrets, recovery codes and passkeys are intentionally preserved.
    S.setCookie(res, '', 0);
    logAuditEvent({actorId: user._id, actorRole: 'operator', action: 'ADMIN_OPERATOR_PASSWORD_RESET', targetEntity: 'User', targetId: user._id});
    res.json({message: 'Password reset. Sign in with your new password and complete authenticator verification.'});
  } catch (error) {
    if (error.code === 11000) return deny();
    next(error);
  }
};
exports.authorized = authorized;

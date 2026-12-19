const mongoose = require('mongoose');
module.exports = mongoose.model('PasswordReset', new mongoose.Schema({
  _id: {type: mongoose.Schema.Types.ObjectId, ref: 'User'},
  purpose:{type:String,enum:['reset','invitation'],default:'reset'},
  tokenHash: {type: String, required: true, select: false, unique: true},
  credentialVersion: {type: Number, required: true},
  requestedAt: {type: Date, required: true},
  expiresAt: {type: Date, required: true, index: {expireAfterSeconds: 0}}
}));

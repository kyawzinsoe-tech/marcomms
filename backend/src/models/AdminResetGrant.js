const mongoose = require('mongoose');
// Keep consumed hashes permanently: a restart or reusing an old environment
// value must never make an operator recovery credential usable again.
module.exports = mongoose.model('AdminResetGrant', new mongoose.Schema({
  _id: String,
  consumedAt: {type: Date, default: Date.now}
}));

const mongoose = require("mongoose");

const lockSchema = new mongoose.Schema({
  _id: { type: String },
  locked: { type: Boolean, default: false },
  holder: { type: String, default: null },
  lockedAt: { type: Date },
});

module.exports = mongoose.model("MatchLock", lockSchema);

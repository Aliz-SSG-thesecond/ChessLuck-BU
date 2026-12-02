const mongoose = require("mongoose");
const Game = require("../models/Games");
const Waitlist = require("../models/matchmaking");
const MatchLock = require("../models/MatchLock");
const { CLOCK_MS } = require("../models/Games");

const LOCK_ID = "matchmaking";

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function acquireLock(userId) {
  const staleBefore = new Date(Date.now() - 5000);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const doc = await MatchLock.findOneAndUpdate(
        {
          _id: LOCK_ID,
          $or: [{ locked: false }, { lockedAt: { $lt: staleBefore } }],
        },
        { $set: { locked: true, holder: String(userId), lockedAt: new Date() } },
        { upsert: true, new: true }
      );
      if (doc && doc.holder === String(userId) && doc.locked) return true;
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
    await delay(25);
  }
  return false;
}

async function releaseLock(userId) {
  await MatchLock.updateOne(
    { _id: LOCK_ID, holder: String(userId) },
    { $set: { locked: false, holder: null } }
  );
}

async function createGame(waiterId, joinerId) {
  const game = new Game({
    player1: waiterId,
    player2: joinerId,
    gameID: new mongoose.Types.ObjectId().toString(),
    state: "deck-selection",
    whiteMs: CLOCK_MS,
    blackMs: CLOCK_MS,
  });
  await game.save();
  return game;
}

async function claimOrQueue(userId) {
  const claimed = await Waitlist.findOneAndDelete({ userID: { $ne: userId } });
  if (claimed) {
    await Waitlist.deleteOne({ userID: userId });
    const game = await createGame(claimed.userID, userId);
    return { status: "matched", game };
  }

  await Waitlist.updateOne(
    { userID: userId },
    { $setOnInsert: { userID: userId, joinedAt: new Date() } },
    { upsert: true }
  );
  return { status: "waiting" };
}

async function joinMatchmaking(userId) {
  const locked = await acquireLock(userId);
  if (!locked) {
    await Waitlist.updateOne(
      { userID: userId },
      { $setOnInsert: { userID: userId, joinedAt: new Date() } },
      { upsert: true }
    );
    return { status: "waiting" };
  }

  try {
    return await claimOrQueue(userId);
  } finally {
    await releaseLock(userId);
  }
}

module.exports = { joinMatchmaking };

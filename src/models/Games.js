const mongoose = require("mongoose");

const CLOCK_MS = 10 * 60 * 1000;

const gameSchema = new mongoose.Schema({
  gameID: { type: String, unique: true, required: true },
  player1: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  player2: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  player1Deck: { type: mongoose.Schema.Types.ObjectId, ref: "decks" },
  player2Deck: { type: mongoose.Schema.Types.ObjectId, ref: "decks" },
  offeredDecks: [{ type: mongoose.Schema.Types.ObjectId, ref: "decks" }],
  boardState: { type: String },
  turn: { type: String, enum: ["white", "black"], default: "white" },
  state: {
    type: String,
    enum: ["waiting", "deck-selection", "playing", "finished"],
    default: "deck-selection",
  },
  moves: [
    {
      from: String,
      to: String,
      piece: String,
      timestamp: { type: Date, default: Date.now },
    },
  ],
  whiteMs: { type: Number, default: CLOCK_MS },
  blackMs: { type: Number, default: CLOCK_MS },
  lastTickAt: { type: Date },
  winner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  loser: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  isDraw: { type: Boolean, default: false },
  endReason: {
    type: String,
    enum: ["checkmate", "draw", "resignation", "timeout"],
  },
  createdAt: { type: Date, default: Date.now },
  endedAt: { type: Date },
});

module.exports = mongoose.model("Game", gameSchema);
module.exports.CLOCK_MS = CLOCK_MS;

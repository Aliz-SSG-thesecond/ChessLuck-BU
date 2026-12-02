const mongoose = require("mongoose");
const Game = require("../models/Games");

function idOf(player) {
  if (!player) return "";
  return String(player._id || player);
}

function isParticipant(game, userId) {
  if (!game || userId == null) return false;
  const id = String(userId);
  return idOf(game.player1) === id || idOf(game.player2) === id;
}

function sideOf(game, userId) {
  return idOf(game.player1) === String(userId) ? "white" : "black";
}

async function loadGameForUser(gameId, userId) {
  if (!mongoose.isValidObjectId(gameId)) return null;
  const game = await Game.findById(gameId);
  if (!game || !isParticipant(game, userId)) return null;
  return game;
}

module.exports = {
  idOf,
  isParticipant,
  sideOf,
  loadGameForUser,
};

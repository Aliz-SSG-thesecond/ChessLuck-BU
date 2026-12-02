const mongoose = require("mongoose");
const Game = require("../models/Games");
const logger = require("../logger");
const { joinMatchmaking } = require("../services/matchmaking");
const { loadGameForUser } = require("../services/gameAccess");
const { offeredDeckList, openPosition } = require("../services/decks");

const GENERIC = "Something went wrong. Please try again.";

let io;

exports.setIO = (socketIO) => {
  io = socketIO;
};

exports.matchmaking = async (req, res) => {
  try {
    const result = await joinMatchmaking(req.user._id);
    if (result.status === "waiting") {
      req.flash("success_msg", "Please wait for a match...");
      return res.render("waiting", { userId: req.user._id });
    }

    const { game } = result;
    io?.to(String(game.player1)).emit("goToDeckSelection", { gameId: game._id });
    io?.to(String(game.player2)).emit("goToDeckSelection", { gameId: game._id });
    req.flash("success_msg", "Match found.");
    return res.redirect(`/game/${game._id}/deck-selection`);
  } catch (err) {
    logger.error({ err }, "matchmaking failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/");
  }
};

exports.deckselection = async (req, res) => {
  try {
    const game = await loadGameForUser(req.params.gameId, req.user._id);
    if (!game) {
      req.flash("err_msg", "Game not found.");
      return res.redirect("/");
    }
    const { decks } = await offeredDeckList(game);
    return res.render("deckSelection", {
      decks,
      gameId: game._id,
      currentUserId: req.user._id,
    });
  } catch (err) {
    logger.error({ err }, "deck selection failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/");
  }
};

exports.savingdeck = async (req, res) => {
  try {
    const game = await loadGameForUser(req.params.gameId, req.user._id);
    if (!game) {
      req.flash("err_msg", "Game not found.");
      return res.redirect("/");
    }
    if (game.boardState) {
      return res.redirect(`/game/${game._id}`);
    }

    const { selectedDeck } = req.body;
    if (!mongoose.isValidObjectId(selectedDeck)) {
      req.flash("err_msg", "Choose one of the offered decks.");
      return res.redirect(`/game/${game._id}/deck-selection`);
    }
    const allowed = (game.offeredDecks || []).some((id) => String(id) === String(selectedDeck));
    if (!allowed) {
      req.flash("err_msg", "Choose one of the offered decks.");
      return res.redirect(`/game/${game._id}/deck-selection`);
    }

    const isWhite = String(game.player1) === String(req.user._id);
    if (isWhite) game.player1Deck = selectedDeck;
    else game.player2Deck = selectedDeck;
    await game.save();

    const opened = await openPosition(game);
    if (opened.boardState) {
      io?.to(String(opened.player1)).emit("bothDecksSelected", { gameId: opened._id });
      io?.to(String(opened.player2)).emit("bothDecksSelected", { gameId: opened._id });
      return res.redirect(`/game/${opened._id}`);
    }

    req.flash("success_msg", "Deck selected. Waiting for your opponent.");
    return res.redirect(`/game/${game._id}/deck-selection`);
  } catch (err) {
    logger.error({ err }, "saving deck failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/");
  }
};

exports.startGame = async (req, res) => {
  try {
    const game = await loadGameForUser(req.params.gameId, req.user._id);
    if (!game || !game.boardState) {
      req.flash("err_msg", "Both players need to select decks first.");
      return res.redirect(`/game/${req.params.gameId}/deck-selection`);
    }
    return res.redirect(`/game/${game._id}`);
  } catch (err) {
    logger.error({ err }, "start game failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/");
  }
};

exports.gamePage = async (req, res) => {
  try {
    const game = await Game.findById(req.params.gameId).populate("player1 player2");
    if (!game) {
      req.flash("err_msg", "Game not found.");
      return res.redirect("/");
    }
    const userId = String(req.user._id);
    const player1Id = String(game.player1._id);
    const player2Id = String(game.player2._id);
    if (userId !== player1Id && userId !== player2Id) {
      req.flash("err_msg", "Game not found.");
      return res.redirect("/");
    }

    return res.render("play", {
      gameId: game._id,
      currentUserId: req.user._id,
      player1: game.player1,
      player2: game.player2,
      amWhite: userId === player1Id,
      initialFen: game.boardState || "",
    });
  } catch (err) {
    logger.error({ err }, "game page failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/");
  }
};

exports.waitingPage = (req, res) => {
  res.render("waiting", { userId: req.user.id });
};

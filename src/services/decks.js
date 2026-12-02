const Deck = require("../models/decks");
const Game = require("../models/Games");
const { buildInitialFenFromDecks } = require("./fen");
const { CLOCK_MS } = require("../models/Games");

async function offeredDeckList(game) {
  if (!game.offeredDecks || game.offeredDecks.length === 0) {
    const randomDecks = await Deck.aggregate([{ $sample: { size: 3 } }]);
    const ids = randomDecks.map((deck) => deck._id);
    const updated = await Game.findOneAndUpdate(
      {
        _id: game._id,
        $or: [{ offeredDecks: { $size: 0 } }, { offeredDecks: { $exists: false } }],
      },
      { $set: { offeredDecks: ids } },
      { new: true }
    );
    const stored = updated || (await Game.findById(game._id));
    const decks = await Deck.find({ _id: { $in: stored.offeredDecks } });
    return { game: stored, decks };
  }

  const decks = await Deck.find({ _id: { $in: game.offeredDecks } });
  return { game, decks };
}

async function openPosition(game) {
  if (game.boardState || !game.player1Deck || !game.player2Deck) return game;
  const [whiteDeck, blackDeck] = await Promise.all([
    Deck.findById(game.player1Deck),
    Deck.findById(game.player2Deck),
  ]);
  if (!whiteDeck || !blackDeck) return game;

  const fen = buildInitialFenFromDecks(whiteDeck.fenRank, blackDeck.fenRank);
  const updated = await Game.findOneAndUpdate(
    { _id: game._id, boardState: { $in: [null, ""] } },
    {
      $set: {
        boardState: fen,
        turn: "white",
        state: "playing",
        lastTickAt: new Date(),
        whiteMs: game.whiteMs || CLOCK_MS,
        blackMs: game.blackMs || CLOCK_MS,
      },
    },
    { new: true }
  );
  return updated || Game.findById(game._id);
}

module.exports = { offeredDeckList, openPosition };

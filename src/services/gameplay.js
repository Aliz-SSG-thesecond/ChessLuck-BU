const { Chess } = require("chess.js");
const Game = require("../models/Games");
const User = require("../models/User");
const logger = require("../logger");
const { isParticipant, sideOf, idOf } = require("./gameAccess");
const { CLOCK_MS } = require("../models/Games");

function liveClocks(game, now = Date.now()) {
  let whiteMs = game.whiteMs ?? CLOCK_MS;
  let blackMs = game.blackMs ?? CLOCK_MS;
  if (game.state === "playing" && game.lastTickAt) {
    const elapsed = Math.max(0, now - new Date(game.lastTickAt).getTime());
    if (game.turn === "white") whiteMs -= elapsed;
    else blackMs -= elapsed;
  }
  return { whiteMs, blackMs };
}

async function finishGame({ gameId, winnerId, loserId, isDraw, endReason }) {
  const finished = await Game.findOneAndUpdate(
    { _id: gameId, state: "playing" },
    {
      $set: {
        state: "finished",
        winner: winnerId || undefined,
        loser: loserId || undefined,
        isDraw: Boolean(isDraw),
        endReason,
        endedAt: new Date(),
      },
    },
    { new: true }
  );
  if (!finished) return null;

  if (winnerId && loserId) {
    await User.updateOne({ _id: winnerId }, { $inc: { wins: 1 } });
    await User.updateOne({ _id: loserId }, { $inc: { losses: 1 } });
  } else if (isDraw) {
    await User.updateOne({ _id: finished.player1 }, { $inc: { draws: 1 } });
    await User.updateOne({ _id: finished.player2 }, { $inc: { draws: 1 } });
  }

  return finished;
}

function clockPayload(game, now) {
  const clocks = liveClocks(game, now);
  return {
    fen: game.boardState,
    turn: game.turn,
    whiteMs: Math.max(0, clocks.whiteMs),
    blackMs: Math.max(0, clocks.blackMs),
  };
}

async function expireIfNeeded(game, userId, now = Date.now()) {
  if (!game || game.state !== "playing") return null;
  const side = sideOf(game, userId);
  const clocks = liveClocks(game, now);
  const moverOut = side === "white" ? clocks.whiteMs <= 0 : clocks.blackMs <= 0;
  if (!moverOut || game.turn !== side) return null;

  const winnerId = side === "white" ? idOf(game.player2) : idOf(game.player1);
  const loserId = idOf(userId);
  const finished = await finishGame({
    gameId: game._id,
    winnerId,
    loserId,
    isDraw: false,
    endReason: "timeout",
  });
  if (!finished) return null;
  return {
    reason: "timeout",
    winner: winnerId,
  };
}

async function applyMove(gameId, userId, { from, to }) {
  const game = await Game.findById(gameId);
  if (!game || !isParticipant(game, userId)) {
    return { ok: false, error: "forbidden" };
  }
  if (game.state !== "playing" || !game.boardState) {
    return { ok: false, error: "not_playing" };
  }

  const expired = await expireIfNeeded(game, userId);
  if (expired) return { ok: false, ended: expired };

  const side = sideOf(game, userId);
  if (game.turn !== side) {
    return { ok: false, error: "not_your_turn" };
  }

  const chess = new Chess();
  try {
    chess.load(game.boardState);
  } catch (err) {
    return { ok: false, error: "bad_position" };
  }

  const expectedTurn = chess.turn() === "w" ? "white" : "black";
  if (expectedTurn !== side) {
    return { ok: false, error: "not_your_turn" };
  }

  const move = chess.move({ from, to, promotion: "q" });
  if (!move) {
    return { ok: false, error: "illegal" };
  }

  const now = Date.now();
  const clocks = liveClocks(game, now);
  const whiteMs = Math.max(0, clocks.whiteMs);
  const blackMs = Math.max(0, clocks.blackMs);
  const nextTurn = chess.turn() === "w" ? "white" : "black";

  const updated = await Game.findOneAndUpdate(
    { _id: game._id, state: "playing", turn: side, boardState: game.boardState },
    {
      $set: {
        boardState: chess.fen(),
        turn: nextTurn,
        whiteMs,
        blackMs,
        lastTickAt: new Date(now),
      },
      $push: { moves: { from, to, piece: move.piece } },
    },
    { new: true }
  );
  if (!updated) return { ok: false, error: "conflict" };

  const payload = {
    from,
    to,
    fen: chess.fen(),
    turn: nextTurn,
    san: move.san,
    whiteMs,
    blackMs,
  };

  if (chess.isGameOver()) {
    let winnerId = null;
    let loserId = null;
    let endReason = "draw";
    const isDraw = !chess.isCheckmate();
    if (chess.isCheckmate()) {
      const whiteId = idOf(game.player1);
      const blackId = idOf(game.player2);
      winnerId = move.color === "w" ? whiteId : blackId;
      loserId = move.color === "w" ? blackId : whiteId;
      endReason = "checkmate";
    }
    const finished = await finishGame({
      gameId: game._id,
      winnerId,
      loserId,
      isDraw,
      endReason,
    });
    if (finished) {
      payload.ended = {
        reason: endReason,
        winner: winnerId,
      };
    }
  }

  return { ok: true, payload };
}

async function resignGame(gameId, userId) {
  const game = await Game.findById(gameId);
  if (!game || !isParticipant(game, userId)) return { ok: false };
  if (game.state !== "playing") return { ok: false };

  const side = sideOf(game, userId);
  const winnerId = side === "white" ? idOf(game.player2) : idOf(game.player1);
  const finished = await finishGame({
    gameId: game._id,
    winnerId,
    loserId: idOf(userId),
    isDraw: false,
    endReason: "resignation",
  });
  if (!finished) return { ok: false };
  return { ok: true, ended: { reason: "resignation", winner: winnerId } };
}

async function sweepExpiredGames(io, now = Date.now()) {
  const games = await Game.find({ state: "playing" }).select(
    "player1 player2 turn whiteMs blackMs lastTickAt state"
  );

  for (const game of games) {
    const clocks = liveClocks(game, now);
    const sideToMoveOut = game.turn === "white" ? clocks.whiteMs <= 0 : clocks.blackMs <= 0;
    if (!sideToMoveOut) continue;

    const winnerId = game.turn === "white" ? idOf(game.player2) : idOf(game.player1);
    const loserId = game.turn === "white" ? idOf(game.player1) : idOf(game.player2);

    const finished = await finishGame({
      gameId: game._id,
      winnerId,
      loserId,
      isDraw: false,
      endReason: "timeout",
    });

    if (finished) {
      io.to(String(game._id)).emit("gameEnded", { reason: "timeout", winner: winnerId });
    }
  }
}

function startClockSweeper(io, intervalMs = 2000) {
  const timer = setInterval(() => {
    sweepExpiredGames(io).catch((err) => logger.error({ err }, "clock sweep failed"));
  }, intervalMs);

  if (typeof timer.unref === "function") timer.unref();
  return timer;
}

module.exports = {
  liveClocks,
  clockPayload,
  finishGame,
  expireIfNeeded,
  applyMove,
  resignGame,
  sweepExpiredGames,
  startClockSweeper,
};

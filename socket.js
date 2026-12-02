const { Server } = require("socket.io");
const passport = require("passport");
const Message = require("./src/models/Message");
const Game = require("./src/models/Games");
const logger = require("./src/logger");
const { loadGameForUser, idOf } = require("./src/services/gameAccess");
const { applyMove, resignGame, clockPayload, expireIfNeeded } = require("./src/services/gameplay");
const { areFriends } = require("./src/controllers/friendsController");
const { chatTextSchema } = require("./src/validation/schemas");

function wrap(middleware) {
  return (socket, next) => middleware(socket.request, {}, next);
}

function dmRoom(a, b) {
  const ids = [String(a), String(b)].sort();
  return `dm-${ids[0]}-${ids[1]}`;
}

function initSocket(server, sessionMiddleware) {
  const io = new Server(server);

  io.use(wrap(sessionMiddleware));
  io.use(wrap(passport.initialize()));
  io.use(wrap(passport.session()));
  io.use((socket, next) => {
    if (!socket.request.user) return next(new Error("unauthorized"));
    return next();
  });

  io.on("connection", (socket) => {
    const user = socket.request.user;
    socket.join(String(user._id));
    logger.info({ userId: String(user._id) }, "socket connected");

    socket.on("joinChat", async (payload = {}) => {
      try {
        if (payload.gameId) {
          const game = await loadGameForUser(payload.gameId, user._id);
          if (!game) return;
          socket.join(`chat-${game._id}`);
          return;
        }
        if (payload.friendId && (await areFriends(user._id, payload.friendId))) {
          socket.join(dmRoom(user._id, payload.friendId));
        }
      } catch (err) {
        logger.error({ err }, "join chat failed");
      }
    });

    socket.on("chatMessage", async (payload = {}) => {
      try {
        const parsed = chatTextSchema.validate(payload.text);
        if (parsed.error) return;

        if (payload.gameId) {
          const game = await loadGameForUser(payload.gameId, user._id);
          if (!game) return;
          const receiver = idOf(game.player1) === String(user._id) ? game.player2 : game.player1;
          const message = await Message.create({
            gameId: game._id,
            sender: user._id,
            receiver,
            text: parsed.value,
            time: new Date(),
          });
          io.to(`chat-${game._id}`).emit("chatMessage", {
            text: message.text,
            time: message.time,
            senderId: String(user._id),
          });
          return;
        }

        if (payload.friendId && (await areFriends(user._id, payload.friendId))) {
          const message = await Message.create({
            sender: user._id,
            receiver: payload.friendId,
            text: parsed.value,
            time: new Date(),
          });
          io.to(dmRoom(user._id, payload.friendId)).emit("chatMessage", {
            text: message.text,
            time: message.time,
            senderId: String(user._id),
          });
        }
      } catch (err) {
        logger.error({ err }, "chat message failed");
      }
    });

    socket.on("joinGame", async ({ gameId } = {}) => {
      try {
        const game = await Game.findById(gameId).populate("player1Deck player2Deck");
        if (!game || idOf(game.player1) !== String(user._id) && idOf(game.player2) !== String(user._id)) {
          return;
        }
        socket.join(String(game._id));

        const ended = await expireIfNeeded(game, user._id);
        if (ended) {
          io.to(String(game._id)).emit("gameEnded", ended);
          return;
        }

        socket.emit("initBoard", clockPayload(game));
        const msgs = await Message.find({ gameId: game._id }).sort({ time: 1 }).limit(50);
        socket.emit(
          "chatHistory",
          msgs.map((message) => ({
            text: message.text,
            time: message.time,
            senderId: String(message.sender),
          }))
        );
      } catch (err) {
        logger.error({ err }, "join game failed");
      }
    });

    socket.on("playerMove", async ({ gameId, from, to } = {}) => {
      try {
        const result = await applyMove(gameId, user._id, { from, to });
        if (!result.ok) {
          if (result.ended) io.to(String(gameId)).emit("gameEnded", result.ended);
          else socket.emit("invalidMove", { from, to, reason: result.error });
          return;
        }
        socket.to(String(gameId)).emit("opponentMove", result.payload);
        socket.emit("moveAccepted", result.payload);
        if (result.payload.ended) io.to(String(gameId)).emit("gameEnded", result.payload.ended);
      } catch (err) {
        logger.error({ err }, "player move failed");
      }
    });

    socket.on("resign", async ({ gameId } = {}) => {
      try {
        const result = await resignGame(gameId, user._id);
        if (result.ok) io.to(String(gameId)).emit("gameEnded", result.ended);
      } catch (err) {
        logger.error({ err }, "resign failed");
      }
    });

    socket.on("disconnect", () => {
      logger.info({ userId: String(user._id) }, "socket disconnected");
    });
  });

  return io;
}

module.exports = initSocket;

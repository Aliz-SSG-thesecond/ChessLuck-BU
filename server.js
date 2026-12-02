const http = require("http");
const mongoose = require("mongoose");

const config = require("./src/config");
const logger = require("./src/logger");
const { createApp } = require("./app");
const { createSessionMiddleware } = require("./src/session");
const initSocket = require("./socket");
const gameController = require("./src/controllers/gameController");
const { startClockSweeper } = require("./src/services/gameplay");
const DeckModel = require("./src/models/decks");
const deckData = require("./src/data/decks.json");

async function start() {
  await mongoose.connect(config.db.uri);
  logger.info("Connected to MongoDB");

  const deckCount = await DeckModel.countDocuments();
  if (deckCount === 0) {
    await DeckModel.insertMany(deckData);
    logger.info({ count: deckData.length }, "Seeded decks");
  } else {
    logger.info({ count: deckCount }, "Database already contains decks");
  }

  // One session middleware shared by Express and Socket.IO.
  const sessionMiddleware = createSessionMiddleware();
  const app = createApp(sessionMiddleware);

  const server = http.createServer(app);
  const io = initSocket(server, sessionMiddleware);
  gameController.setIO(io);
  startClockSweeper(io);

  server.listen(config.app.port, () => {
    logger.info({ port: config.app.port }, "Server listening");
  });
}

start().catch((err) => {
  logger.error({ err }, "Startup failed");
  process.exit(1);
});

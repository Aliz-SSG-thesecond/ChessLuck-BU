const test = require("node:test");
const assert = require("node:assert/strict");

const {
  expandRow,
  compressRow,
  buildInitialFenFromDecks,
} = require("../src/services/fen");

test("expandRow turns digit runs into empty squares", () => {
  assert.equal(expandRow("8"), "11111111");
  assert.equal(expandRow("4k3"), "1111k111");
  assert.equal(expandRow("rnbqkbnr"), "rnbqkbnr");
});

test("compressRow collapses empty squares back into digits", () => {
  assert.equal(compressRow("11111111"), "8");
  assert.equal(compressRow("1111k111"), "4k3");
  assert.equal(compressRow("rnbqkbnr"), "rnbqkbnr");
});

test("builds the classic starting position from two full decks", () => {
  assert.equal(
    buildInitialFenFromDecks("rnbqkbnr", "rnbqkbnr"),
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
  );
});

test("drops castling rights when the king is not on e1/e8", () => {
  const fen = buildInitialFenFromDecks("rnbq1bnr", "rnbq1bnr");
  assert.ok(fen.includes(" w - "), `expected no castling rights, got: ${fen}`);
});

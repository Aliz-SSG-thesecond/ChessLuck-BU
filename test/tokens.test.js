const test = require("node:test");
const assert = require("node:assert/strict");

const { randomToken, hashToken } = require("../src/utils/tokens");

test("hashToken is deterministic and produces 64 hex chars", () => {
  const a = hashToken("hello");
  const b = hashToken("hello");
  assert.equal(a, b);
  assert.match(a, /^[0-9a-f]{64}$/);
});

test("randomToken produces unique 64 hex char tokens", () => {
  const a = randomToken();
  const b = randomToken();
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, b);
});

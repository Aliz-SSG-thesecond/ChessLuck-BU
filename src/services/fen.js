function expandRow(row) {
  let out = "";
  for (const ch of row) {
    if (/\d/.test(ch)) out += "1".repeat(Number(ch));
    else out += ch;
  }
  return out;
}

function compressRow(row) {
  let out = "";
  let run = 0;
  for (const ch of row) {
    if (ch === "1") {
      run += 1;
    } else {
      if (run) {
        out += String(run);
        run = 0;
      }
      out += ch;
    }
  }
  if (run) out += String(run);
  return out;
}

function normalizeRankString(rank) {
  if (!rank) return "11111111";
  const firstField = String(rank).split(" ")[0];
  const row = firstField.includes("/") ? firstField.split("/")[0] : firstField;
  const expanded = expandRow(row);
  return expanded.slice(0, 8).padEnd(8, "1");
}

function castlingForRank(rank, color) {
  const king = color === "w" ? "K" : "k";
  const rook = color === "w" ? "R" : "r";
  if (rank[4] !== king) return "";
  let flags = "";
  if (rank[7] === rook) flags += color === "w" ? "K" : "k";
  if (rank[0] === rook) flags += color === "w" ? "Q" : "q";
  return flags;
}

function castlingField(whiteRank, blackRank) {
  return castlingForRank(whiteRank, "w") + castlingForRank(blackRank, "b") || "-";
}

function buildInitialFenFromDecks(whiteBackRank, blackBackRank) {
  const white = normalizeRankString(whiteBackRank).toUpperCase();
  const black = normalizeRankString(blackBackRank).toLowerCase();
  const rows = [
    compressRow(black),
    "p".repeat(8),
    "8",
    "8",
    "8",
    "8",
    "P".repeat(8),
    compressRow(white),
  ];
  return `${rows.join("/")} w ${castlingField(white, black)} - 0 1`;
}

module.exports = {
  expandRow,
  compressRow,
  normalizeRankString,
  castlingForRank,
  castlingField,
  buildInitialFenFromDecks,
};

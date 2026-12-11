#!/bin/sh
# Builds the original C Tents generator and records reference puzzles,
# with the original solver's answers, for the TypeScript port's tests.
#
# Usage: tools/c-reference/generate-fixtures.sh [path-to-original-puzzles-repo]
# Needs: gcc, node. Default puzzles path: ../puzzles (sibling folder).

set -e

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
PUZZLES="${1:-$ROOT/../puzzles}"
BUILD="$HERE/build"
OUT="$ROOT/src/games/tents/testing/reference-puzzles.json"

mkdir -p "$BUILD" "$(dirname "$OUT")"
gcc -O2 -std=c99 -I"$PUZZLES" -o "$BUILD/tents-reference" \
    "$HERE/tents-reference.c" \
    "$PUZZLES/tents.c" "$PUZZLES/matching.c" "$PUZZLES/dsf.c" \
    "$PUZZLES/tree234.c" "$PUZZLES/random.c" "$PUZZLES/malloc.c" \
    "$PUZZLES/misc.c" "$PUZZLES/nullfe.c"

# Parameter sets: every preset size the app offers at both difficulties
# (the original's letters: e = Easy, t = Tricky, the app's Easy and Hard),
# the custom maximum 15×15, smaller and in-between sizes, 4×4 (where Tricky
# falls back to Easy), non-square grids, and short game IDs (which start
# from the original's default, 8×8 Easy).
PARAMS=""
for n in 6 8 10 12 15; do
    for d in e t; do PARAMS="$PARAMS ${n}x${n}d$d"; done
done
PARAMS="$PARAMS 4x4dt 5x5de 5x5dt 7x7dt 8x10de 12x6dt 15x8dt 8 10x6"

# Seeds: a fixed mix of short seeds and 15-digit seeds like the app makes.
SEEDS=""
i=1
while [ $i -le 20 ]; do
    SEEDS="$SEEDS $i $((i * 7919))$((i * 104729))31337"
    i=$((i + 1))
done

TSV="$BUILD/reference.tsv"
: > "$TSV"
for p in $PARAMS; do
    "$BUILD/tents-reference" "$p" $SEEDS >> "$TSV"
done

node -e '
const fs = require("fs");
const rows = fs.readFileSync(process.argv[1], "utf8").trim().split(/\r?\n/)
  .map(l => { const [params, seed, description, solution] = l.split("\t");
              return { params, seed, description, solution }; });
fs.writeFileSync(process.argv[2], JSON.stringify(rows, null, 2) + "\n");
console.log(rows.length + " reference puzzles written to " + process.argv[2]);
' "$TSV" "$OUT"

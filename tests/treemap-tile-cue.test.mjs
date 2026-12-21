import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TILE_ARROW_SIZE,
  TILE_HEADING_SPACE,
  tileArrowTop,
  tileCue,
  tileCueInSpace,
  tilePillTop,
} from "../lib/treemap-tile-cue.ts";

test("a heading over the tile pushes the pill down; none leaves it centred", () => {
  const rect = { width: 300, height: 200 };
  const free = tilePillTop("UN Secretariat", "See details", rect, {
    valueShown: true,
  });
  const leading = tilePillTop("UN Secretariat", "See details", rect, {
    valueShown: true,
    leading: true,
  });
  assert.equal(typeof free, "number");
  assert.equal(typeof leading, "number");
  assert.ok(leading > free);
  assert.ok(leading >= TILE_HEADING_SPACE);
});

test("a narrow tile gets the arrow centred above the name, not the pill", () => {
  const rect = { width: 90, height: 160 };
  assert.equal(
    tilePillTop("WFP", "See details", rect, { valueShown: true }),
    null,
  );
  const top = tileArrowTop("WFP", rect, { valueShown: true });
  assert.equal(typeof top, "number");
  // Clear of the name and value at the bottom (16px padding, two lines).
  assert.ok(top + 28 + 4 <= rect.height - 16 - 2 * 15);
});

test("the arrow is centred horizontally, never in a corner", () => {
  for (const rect of [
    { width: 90, height: 160 },
    { width: 60, height: 90 },
    { width: 140, height: 90 },
  ]) {
    const cue = tileCue("WFP", "See details", rect, { valueShown: true });
    assert.equal(cue?.kind, "arrow", JSON.stringify(rect));
    assert.equal(cue.start, Math.round((rect.width - TILE_ARROW_SIZE) / 2));
    // Centred in the space above the name and value.
    const free = rect.height - 16 - 2 * 15;
    assert.ok(Math.abs(cue.top - (free - TILE_ARROW_SIZE) / 2) <= 0.5);
  }
});

test("a small space between name and top still takes the centred arrow", () => {
  // 36px above the label: too little for the old 8px margins, enough for
  // the 4px margins.
  const rect = { width: 120, height: 16 + 2 * 15 + 36 };
  const cue = tileCue("WFP", "See details", rect, { valueShown: true });
  assert.deepEqual(cue, { kind: "arrow", top: 4, start: 46 });
});

test("a heading over the tile keeps the arrow below it", () => {
  const rect = { width: 90, height: 140 };
  const cue = tileCue("WFP", "See details", rect, {
    valueShown: true,
    leading: true,
  });
  assert.equal(cue?.kind, "arrow");
  assert.ok(cue.top >= TILE_HEADING_SPACE + 4);
});

test("no cue fits when the name fills the tile: the tile magnifies", () => {
  const rect = { width: 90, height: 70 };
  assert.equal(
    tileCue("United Nations Children's Fund", "See details", rect, {
      valueShown: true,
    }),
    null,
  );
  assert.equal(
    tileArrowTop("United Nations Children's Fund", rect, { valueShown: true }),
    null,
  );
});

test("a compact tile centres the arrow beside its one line", () => {
  // Short row: a 28px heading over the tile, name and value on one line.
  const wide = tileCue("WFP", "See details", { width: 400, height: 66 }, {
    valueShown: true,
    compact: true,
    leading: true,
    valueLabel: "$1.2B",
  });
  assert.deepEqual(wide, {
    kind: "arrow",
    top: TILE_HEADING_SPACE + Math.round((66 - 28 - 28) / 2),
    start: 186,
  });
  // The line passes the middle: the arrow is centred in the space after it.
  const name = "United Nations Development Programme";
  const after = tileCue(name, "See details", { width: 360, height: 66 }, {
    valueShown: true,
    compact: true,
    leading: true,
    valueLabel: "$1.2B",
  });
  assert.equal(after?.kind, "arrow");
  const lineEnd = 8 + `${name} $1.2B`.length * 6.8;
  assert.ok(after.start >= lineEnd + 4);
  assert.ok(after.start + 28 <= 360 - 4);
  // No room after the line, or under the heading: no cue.
  assert.equal(
    tileCue(name, "See details", { width: 260, height: 66 }, {
      valueShown: true,
      compact: true,
      valueLabel: "$1.2B",
    }),
    null,
  );
  assert.equal(
    tileCue("WFP", "See details", { width: 400, height: 56 }, {
      valueShown: true,
      compact: true,
      leading: true,
    }),
    null,
  );
});

test("a free band of a tile with its own text layout", () => {
  assert.deepEqual(
    tileCueInSpace(200, { top: 60, height: 100 }, "See details"),
    { kind: "pill", top: 94 },
  );
  assert.deepEqual(tileCueInSpace(200, { top: 60, height: 40 }, "See details"), {
    kind: "arrow",
    top: 66,
    start: 86,
  });
  assert.deepEqual(tileCueInSpace(200, { top: 60, height: 100 }, null), {
    kind: "arrow",
    top: 96,
    start: 86,
  });
  assert.equal(tileCueInSpace(200, { top: 60, height: 30 }, "See details"), null);
  assert.equal(tileCueInSpace(30, { top: 0, height: 100 }, "See details"), null);
});

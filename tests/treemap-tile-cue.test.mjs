import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TILE_HEADING_SPACE,
  tileArrowTop,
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
  assert.ok(top + 28 + 8 <= rect.height - 16 - 2 * 15);
});

test("the arrow falls back to the corner when the name fills the tile", () => {
  const rect = { width: 90, height: 70 };
  assert.equal(
    tileArrowTop("United Nations Children's Fund", rect, { valueShown: true }),
    null,
  );
  assert.equal(tileArrowTop("WFP", rect, { valueShown: false, compact: true }), null);
});

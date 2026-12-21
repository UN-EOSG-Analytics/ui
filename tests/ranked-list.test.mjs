import assert from "node:assert/strict";
import { test } from "node:test";
import {
  foldForFilter,
  formatShare,
  rankedListColumns,
  rankItems,
} from "../lib/ranked-list.ts";

test("folding ignores case, diacritics and outer spaces", () => {
  assert.equal(foldForFilter("  Côte d’Ivoire "), "cote d’ivoire");
  assert.equal(foldForFilter("TÜRKİYE"), foldForFilter("türkiye"));
});

test("equal amounts share a rank; shares use the positive total", () => {
  const ranks = rankItems([
    { id: "a", amount: 50 },
    { id: "b", amount: 30 },
    { id: "c", amount: 30 },
    { id: "d", amount: 20 },
    { id: "e", amount: -10 },
  ]);
  assert.deepEqual(
    ["a", "b", "c", "d", "e"].map((id) => ranks.get(id).rank),
    [1, 2, 2, 4, 5],
  );
  assert.equal(ranks.get("a").share, 50 / 130);
  assert.equal(ranks.get("e").share, null);
});

test("shares print with one decimal below 10%", () => {
  assert.equal(formatShare(0.1234), "12%");
  assert.equal(formatShare(0.0342), "3.4%");
  assert.equal(formatShare(0.0004), "<0.1%");
});

test("a list with openable rows gets a fourth column for the arrow", () => {
  assert.equal(
    rankedListColumns([{ onOpen: undefined }, { onOpen: () => {} }]),
    "sm:grid-cols-[fit-content(50%)_minmax(0,1fr)_max-content_max-content]",
  );
  assert.equal(
    rankedListColumns([{}, {}]),
    "sm:grid-cols-[fit-content(50%)_minmax(0,1fr)_max-content]",
  );
});

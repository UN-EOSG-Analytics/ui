/** Pure helpers of `RankedDetailList`: filter folding, rank and share. */

/** Lower case, without diacritics: "Côte" and "cote" match. */
export function foldForFilter(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase()
    .trim();
}

/**
 * Rank by amount among all rows (equal amounts share a rank), and the share
 * of each positive amount in the positive total.
 */
export function rankItems(
  items: readonly { id: string; amount: number }[],
) {
  const ordered = [...items].sort((a, b) => b.amount - a.amount);
  const total = items.reduce((sum, item) => sum + Math.max(0, item.amount), 0);
  const ranks = new Map<string, { rank: number; share: number | null }>();
  ordered.forEach((item, index) => {
    const previous = index > 0 ? ordered[index - 1] : undefined;
    const rank =
      previous && previous.amount === item.amount
        ? ranks.get(previous.id)!.rank
        : index + 1;
    ranks.set(item.id, {
      rank,
      share: item.amount > 0 && total > 0 ? item.amount / total : null,
    });
  });
  return ranks;
}

/** "12%", "3.4%", "<0.1%". */
export function formatShare(share: number): string {
  const percent = share * 100;
  if (percent < 0.1) return "<0.1%";
  return `${percent < 10 ? percent.toFixed(1) : Math.round(percent)}%`;
}


/**
 * Column template of the list on wide screens: name, bar, value, and a
 * fourth column for the "opens details" arrow when any row opens, so the
 * arrow stays on the row's line. Whole literals, so Tailwind finds both.
 */
export function rankedListColumns(
  items: readonly { onOpen?: unknown }[],
): string {
  return items.some((item) => item.onOpen)
    ? "sm:grid-cols-[fit-content(50%)_minmax(0,1fr)_max-content_max-content]"
    : "sm:grid-cols-[fit-content(50%)_minmax(0,1fr)_max-content]";
}

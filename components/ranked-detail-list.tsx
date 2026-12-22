"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { ArrowRight, ChevronDownIcon } from "lucide-react";
import { FinancialPanelBar } from "./financial-panel-parts";
import { SearchInput } from "./search-input";
import { cn } from "../lib/utils";
import { typography } from "../lib/typography";
import {
  foldForFilter,
  formatShare,
  rankedListColumns,
  rankItems,
} from "../lib/ranked-list";

export { foldForFilter, formatShare, rankItems };

interface ListGroup {
  key: string;
  label: string;
  color?: string;
  /**
   * Shown right after the group heading text, outside its collapse button,
   * such as a small info button. Its clicks do not collapse the group.
   * Taken from the group's first row. Used on `group` only, not on
   * `subgroup`.
   */
  labelAddon?: ReactNode;
}

export interface RankedDetailItem {
  id: string;
  label: string;
  description?: string;
  value: ReactNode;
  amount: number;
  /** Chart weight for ordering groups whose area uses a different scale. */
  weight?: number;
  color?: string;
  /**
   * Parts of the bar in their own colors, such as financing instruments.
   * Each part's width is its share of `amount`; the rest of the bar keeps
   * `color`.
   */
  segments?: readonly { id: string; amount: number; color: string }[];
  group?: ListGroup;
  subgroup?: ListGroup;
  /** Other names that the list filter also matches, such as acronyms. */
  keywords?: readonly string[];
  onOpen?: () => void;
  /** The details of this row are open: the row gets `aria-current`. */
  selected?: boolean;
}

/**
 * A text field above the list that narrows it to matching rows. The value is
 * controlled, so that a page can keep it in its URL.
 */
export interface RankedDetailFilter {
  value: string;
  onChange: (value: string) => void;
  /** Accessible name of the field, such as "Filter this list". */
  label: string;
  placeholder?: string;
  /** Show the field only for lists with at least this many rows. */
  minItems?: number;
  /**
   * Whether a row matches. `query` is trimmed, lower case and without
   * diacritics. Default: the label, description or a keyword contains it,
   * with the same folding.
   */
  matches?: (item: RankedDetailItem, query: string) => boolean;
}

export interface RankedDetailListLabels {
  /** Screen-reader text for the rank of a row. */
  rank?: (rank: number, total: number) => string;
  /** The share of a row in the list total, such as "3.2%". */
  share?: (percent: string) => string;
  /** The live count beside the filter. */
  count?: (shown: number, total: number) => string;
  showMore?: (remaining: number) => string;
  showLess?: string;
}

const DEFAULT_LABELS: Required<RankedDetailListLabels> = {
  rank: (rank, total) => `Rank ${rank} of ${total}`,
  share: (percent) => percent,
  count: (shown, total) =>
    shown === total ? `${total} rows` : `${shown} of ${total} rows`,
  showMore: (remaining) => `Show more (${remaining} remaining)`,
  showLess: "Show less",
};

function defaultMatches(item: RankedDetailItem, query: string) {
  return [item.label, item.description ?? "", ...(item.keywords ?? [])].some(
    (text) => foldForFilter(text).includes(query),
  );
}

function groupItems(
  items: readonly RankedDetailItem[],
  dimension: "group" | "subgroup",
) {
  const groups = new Map<
    string,
    {
      label?: string;
      color?: string;
      labelAddon?: ReactNode;
      weight: number;
      items: RankedDetailItem[];
    }
  >();
  for (const item of items) {
    const group = item[dimension];
    const key = group?.key ?? "";
    const entry = groups.get(key) ?? {
      label: group?.label,
      color: group?.color,
      labelAddon: group?.labelAddon,
      weight: 0,
      items: [],
    };
    entry.items.push(item);
    entry.weight += Math.max(0, item.weight ?? item.amount);
    groups.set(key, entry);
  }
  return [...groups].sort(
    ([keyA, a], [keyB, b]) => b.weight - a.weight || keyA.localeCompare(keyB),
  );
}

/**
 * The content of a group. In a full list, a collapsed group stays in the page
 * with `hidden="until-found"`, so that the browser's find opens the group when
 * a row inside matches (browsers without support hide it as before). In a
 * paged list, a collapsed group is plain `hidden`.
 */
function GroupContent({
  as: Element = "div",
  collapsed,
  findable,
  onReveal,
  ...props
}: {
  as?: "div" | "ol";
  collapsed: boolean;
  findable: boolean;
  onReveal: () => void;
} & HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement | null>(null);
  const reveal = useRef(onReveal);
  useEffect(() => {
    reveal.current = onReveal;
  });
  useEffect(() => {
    const element = ref.current;
    if (!element || !findable) return;
    if (collapsed) element.setAttribute("hidden", "until-found");
    else element.removeAttribute("hidden");
  }, [collapsed, findable]);
  useEffect(() => {
    const element = ref.current;
    if (!element || !findable) return;
    const onBeforeMatch = () => reveal.current();
    element.addEventListener("beforematch", onBeforeMatch);
    return () => element.removeEventListener("beforematch", onBeforeMatch);
  }, [findable]);
  return (
    <Element
      ref={(element: HTMLElement | null) => {
        ref.current = element;
      }}
      hidden={findable ? undefined : collapsed}
      {...props}
    />
  );
}

function GroupHeading({
  level,
  className = "sm:col-span-full",
  children,
}: {
  level?: number;
  /** Placement of the heading element; default: a full grid row. */
  className?: string;
  children: ReactNode;
}) {
  if (!level) return <>{children}</>;
  const Heading = `h${Math.min(6, Math.max(2, level))}` as "h2";
  return <Heading className={cn("m-0", className)}>{children}</Heading>;
}

const defaultPageSize = 20;
// Share intrinsic label/value widths through nested groups; bars take the rest.
const columnLayout = "sm:col-span-full sm:grid sm:grid-cols-subgrid";
const textAction =
  "inline-flex min-h-11 items-center text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue";

export function RankedDetailList({
  label,
  items,
  empty = (
    <p className="py-4 text-sm text-muted-foreground">
      No records match the selected filters.
    </p>
  ),
  pageSize = defaultPageSize,
  headingLevel,
  rank: showRank = false,
  share: showShare = false,
  filter,
  labels: labelOverrides,
  rankAmong,
}: {
  label: string;
  items: readonly RankedDetailItem[];
  empty?: ReactNode;
  /** Rows before "Show more". `null` shows all rows, so that find sees them. */
  pageSize?: number | null;
  /**
   * Heading level of the group names (subgroups one level lower), so that
   * screen-reader users can move between groups. Default: no headings.
   */
  headingLevel?: 2 | 3 | 4 | 5;
  /** Show each row's rank by amount among all rows. */
  rank?: boolean;
  /** Show each row's share of the positive list total. */
  share?: boolean;
  filter?: RankedDetailFilter;
  labels?: RankedDetailListLabels;
  /**
   * Rows that rank and share are computed among, when `items` is a part of a
   * longer list. Default: `items`.
   */
  rankAmong?: readonly Pick<RankedDetailItem, "id" | "amount">[];
}) {
  const labels = { ...DEFAULT_LABELS, ...labelOverrides };
  const pageLimit = pageSize ?? Number.POSITIVE_INFINITY;
  const paged = Number.isFinite(pageLimit);
  const [limit, setLimit] = useState(pageLimit);
  const [collapsed, setCollapsed] = useState<{
    itemsKey: string;
    keys: ReadonlySet<string>;
  }>({ itemsKey: "", keys: new Set() });
  const list = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const id = useId();

  // An active filter stays visible, so that it can be cleared, even when
  // other controls make the list shorter than `minItems`.
  const showFilter =
    !!filter &&
    (items.length >= (filter.minItems ?? 0) || filter.value.trim() !== "");
  const query = showFilter ? foldForFilter(filter.value) : "";
  const matches = filter?.matches ?? defaultMatches;
  const shownItems = query
    ? items.filter((item) => matches(item, query))
    : items;
  const rankBase = rankAmong ?? items;
  const ranks = showRank || showShare ? rankItems(rankBase) : null;

  // New search/filter results start expanded so matching records stay visible.
  const itemsKey = JSON.stringify(
    shownItems.map((item) => [item.group?.key, item.subgroup?.key, item.id]),
  );
  const collapsedKeys =
    collapsed.itemsKey === itemsKey ? collapsed.keys : new Set<string>();
  const setGroupCollapsed = (key: string, value: boolean) => {
    setCollapsed((current) => {
      const keys = new Set(current.itemsKey === itemsKey ? current.keys : []);
      if (value) keys.add(key);
      else keys.delete(key);
      return { itemsKey, keys };
    });
  };
  const toggleGroup = (key: string) =>
    setGroupCollapsed(key, !collapsedKeys.has(key));

  const filterField = showFilter && (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      <div className="w-full sm:w-72">
        <SearchInput
          aria-label={filter.label}
          placeholder={filter.placeholder ?? filter.label}
          value={filter.value}
          onChange={(event) => filter.onChange(event.currentTarget.value)}
          showClear
          onClear={() => filter.onChange("")}
          aria-controls={shownItems.length ? id : undefined}
        />
      </div>
      <p role="status" className={cn(typography.caption, "tabular-nums")}>
        {labels.count(shownItems.length, items.length)}
      </p>
    </div>
  );

  if (!shownItems.length)
    return (
      <>
        {filterField}
        {empty}
      </>
    );

  const ranked = groupItems(shownItems, "group").map(([key, group]) => ({
    key,
    label: group.label,
    color: group.color,
    labelAddon: group.labelAddon,
    subgroups: groupItems(group.items, "subgroup").map(([key, subgroup]) => ({
      key,
      label: subgroup.label,
      items: [...subgroup.items].sort(
        (a, b) => b.amount - a.amount || a.label.localeCompare(b.label),
      ),
    })),
  }));
  const max =
    items.reduce((largest, { amount }) => Math.max(largest, amount), 0) || 1;
  const expandedItemCount = ranked.reduce((total, group) => {
    if (collapsedKeys.has(JSON.stringify([group.key]))) return total;
    return (
      total +
      group.subgroups.reduce(
        (count, subgroup) =>
          count +
          (collapsedKeys.has(JSON.stringify([group.key, subgroup.key]))
            ? 0
            : subgroup.items.length),
        0,
      )
    );
  }, 0);
  let remaining = limit;

  return (
    <>
      {filterField}
      <div
        ref={list}
        id={id}
        role="group"
        aria-label={label}
        className={cn(
          "space-y-6 sm:grid sm:gap-x-3 sm:gap-y-6 sm:space-y-0",
          rankedListColumns(items),
        )}
      >
        {ranked.map((group, groupIndex) => {
          if (remaining <= 0) return null;
          const groupKey = JSON.stringify([group.key]);
          const groupCollapsed = collapsedKeys.has(groupKey);
          const groupContentId = `${id}-group-${groupIndex}`;
          return (
            <div
              key={group.key}
              className={columnLayout}
              role={group.label ? "group" : undefined}
              aria-label={group.label}
            >
              {group.label && (
                // The button covers the whole heading through its ::after;
                // the add-on sits above it, so its clicks stay its own. The
                // add-on is outside the heading element: not in its name.
                <div
                  className={cn(
                    typography.subTitle,
                    "relative flex min-h-11 w-full items-center gap-3 border-s-4 px-3 py-3 hover:brightness-95 sm:col-span-full",
                  )}
                  style={{
                    borderInlineStartColor:
                      group.color ?? "var(--color-border)",
                    backgroundColor: group.color
                      ? `color-mix(in srgb, ${group.color} 8%, var(--color-background))`
                      : "var(--color-muted)",
                  }}
                >
                  <GroupHeading level={headingLevel} className="min-w-0">
                    <button
                      type="button"
                      data-ranked-list-group-heading=""
                      aria-expanded={!groupCollapsed}
                      aria-controls={groupContentId}
                      onClick={() => toggleGroup(groupKey)}
                      className="min-w-0 cursor-pointer break-words text-start after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-un-blue"
                    >
                      {group.label}
                    </button>
                  </GroupHeading>
                  {group.labelAddon && (
                    <span className="relative z-[1] flex shrink-0 items-center">
                      {group.labelAddon}
                    </span>
                  )}
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none ms-auto size-4 shrink-0",
                      groupCollapsed && "-rotate-90 rtl:rotate-90",
                    )}
                  />
                </div>
              )}
              <GroupContent
                id={groupContentId}
                collapsed={groupCollapsed}
                findable={!paged}
                onReveal={() => setGroupCollapsed(groupKey, false)}
                className={cn(
                  !groupCollapsed && columnLayout,
                  group.label &&
                    "ms-3 border-s ps-1 max-[359px]:ms-1.5 sm:ms-4 sm:ps-2",
                )}
                style={
                  group.color
                    ? {
                        borderInlineStartColor: `color-mix(in srgb, ${group.color} 30%, var(--color-background))`,
                      }
                    : undefined
                }
              >
                {(!groupCollapsed || !paged) &&
                  group.subgroups.map((subgroup, subgroupIndex) => {
                    if (remaining <= 0) return null;
                    const subgroupKey = JSON.stringify([
                      group.key,
                      subgroup.key,
                    ]);
                    const subgroupCollapsed = collapsedKeys.has(subgroupKey);
                    const subgroupContentId = `${groupContentId}-subgroup-${subgroupIndex}`;
                    // A paged list leaves collapsed rows out; a full list
                    // keeps them, hidden until found.
                    const visible =
                      paged && subgroupCollapsed
                        ? []
                        : subgroup.items.slice(0, remaining);
                    remaining -= visible.length;
                    return (
                      <div
                        key={subgroup.key}
                        role={subgroup.label ? "group" : undefined}
                        aria-label={subgroup.label}
                        className={cn(columnLayout, subgroup.label && "pt-3")}
                      >
                        {subgroup.label && (
                          <GroupHeading
                            level={headingLevel ? headingLevel + 1 : undefined}
                          >
                            <button
                              type="button"
                              data-ranked-list-subgroup-heading=""
                              aria-expanded={!subgroupCollapsed}
                              aria-controls={subgroupContentId}
                              onClick={() => toggleGroup(subgroupKey)}
                              className={cn(
                                typography.body,
                                "sm:col-span-full flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 border-b bg-muted/50 px-3 py-2 text-start font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-un-blue",
                              )}
                            >
                              <span className="min-w-0 break-words">
                                {subgroup.label}
                              </span>
                              <ChevronDownIcon
                                aria-hidden="true"
                                className={cn(
                                  "size-4 shrink-0",
                                  subgroupCollapsed &&
                                    "-rotate-90 rtl:rotate-90",
                                )}
                              />
                            </button>
                          </GroupHeading>
                        )}
                        <GroupContent
                          as="ol"
                          id={subgroupContentId}
                          collapsed={subgroupCollapsed}
                          findable={!paged}
                          onReveal={() => {
                            setGroupCollapsed(subgroupKey, false);
                            setGroupCollapsed(groupKey, false);
                          }}
                          role="list"
                          aria-label={subgroup.label ?? group.label ?? label}
                          className={cn(
                            "divide-y",
                            !subgroupCollapsed && ["border-b", columnLayout],
                            subgroup.label &&
                              "ms-3 border-s ps-1 max-[359px]:ms-1.5 sm:ms-4 sm:ps-2",
                          )}
                        >
                          {visible.map((item) => {
                            const Element = item.onOpen ? "button" : "div";
                            const percent =
                              (Math.max(0, item.amount) / max) * 100;
                            const color = item.color ?? "var(--color-un-blue)";
                            const position = ranks?.get(item.id);
                            return (
                              <li key={item.id} className={columnLayout}>
                                <Element
                                  data-ranked-list-item=""
                                  aria-current={
                                    item.selected ? "true" : undefined
                                  }
                                  type={item.onOpen ? "button" : undefined}
                                  tabIndex={item.onOpen ? undefined : -1}
                                  onClick={item.onOpen}
                                  className={cn(
                                    "flex min-h-11 w-full flex-wrap items-start gap-x-2 gap-y-1.5 px-3 py-2 text-start text-sm focus-visible:outline-2 focus-visible:outline-un-blue sm:items-center sm:gap-3",
                                    columnLayout,
                                    item.onOpen &&
                                      "group/ranked-row cursor-pointer hover:bg-muted",
                                    item.selected && "bg-muted",
                                  )}
                                >
                                  {/* Narrow nested lists: the amount wraps below
                                      the name rather than squeezing it. */}
                                  <span className="flex min-w-[min(7rem,100%)] flex-1 items-baseline gap-2 break-words">
                                    {showRank && position && (
                                      <span
                                        data-ranked-list-rank=""
                                        className="min-w-6 shrink-0 text-end text-xs text-muted-foreground tabular-nums"
                                      >
                                        <span aria-hidden="true">
                                          {position.rank}
                                        </span>
                                        <span className="sr-only">
                                          {labels.rank(
                                            position.rank,
                                            rankBase.length,
                                          )}
                                          :{" "}
                                        </span>
                                      </span>
                                    )}
                                    <span className="min-w-0">
                                      <span className="block">
                                        {item.label}
                                      </span>
                                      {item.description && (
                                        <span className="block text-xs text-muted-foreground">
                                          {item.description}
                                        </span>
                                      )}
                                    </span>
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className="order-last w-full min-w-0 sm:order-none sm:w-auto"
                                  >
                                    <FinancialPanelBar
                                      percent={percent}
                                      color={color}
                                      segments={
                                        item.segments && item.amount > 0
                                          ? item.segments
                                              .filter(
                                                ({ amount }) => amount > 0,
                                              )
                                              .map(({ id, amount, color }) => ({
                                                id,
                                                percent:
                                                  (amount / item.amount) * 100,
                                                color,
                                              }))
                                          : undefined
                                      }
                                    />
                                  </span>
                                  <span className="w-1/5 max-w-28 min-w-14 shrink-0 text-end font-medium break-words tabular-nums sm:w-auto sm:max-w-none">
                                    {item.value}
                                    {showShare && position?.share != null && (
                                      <span
                                        data-ranked-list-share=""
                                        className="block text-xs font-normal text-muted-foreground"
                                      >
                                        {labels.share(
                                          formatShare(position.share),
                                        )}
                                      </span>
                                    )}
                                  </span>
                                  {item.onOpen && (
                                    // The "opens details" cue, as the arrow on
                                    // treemap tiles; always shown, for touch.
                                    <span
                                      aria-hidden="true"
                                      data-ranked-list-open=""
                                      className="flex size-6 shrink-0 items-center justify-center self-center rounded-full bg-secondary text-muted-foreground transition-colors group-hover/ranked-row:bg-un-blue group-hover/ranked-row:text-un-white"
                                    >
                                      <ArrowRight
                                        className="size-3.5"
                                        strokeWidth={2.5}
                                      />
                                    </span>
                                  )}
                                </Element>
                              </li>
                            );
                          })}
                        </GroupContent>
                      </div>
                    );
                  })}
              </GroupContent>
            </div>
          );
        })}
      </div>
      {paged && (expandedItemCount > pageLimit || limit > pageLimit) && (
        <div className="mt-1 flex flex-wrap gap-x-4">
          {expandedItemCount > limit && (
            <button
              ref={more}
              type="button"
              aria-controls={id}
              className={textAction}
              onClick={() => {
                setLimit(limit + pageLimit);
                requestAnimationFrame(() =>
                  list.current
                    ?.querySelectorAll<HTMLElement>("[data-ranked-list-item]")
                    [limit]?.focus(),
                );
              }}
            >
              {labels.showMore(expandedItemCount - limit)}
            </button>
          )}
          {limit > pageLimit && (
            <button
              type="button"
              aria-controls={id}
              className={textAction}
              onClick={() => {
                setLimit(pageLimit);
                requestAnimationFrame(() =>
                  (
                    more.current ??
                    list.current?.querySelector<HTMLElement>("button")
                  )?.focus(),
                );
              }}
            >
              {labels.showLess}
            </button>
          )}
        </div>
      )}
    </>
  );
}

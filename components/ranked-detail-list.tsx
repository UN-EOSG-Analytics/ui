"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDownIcon } from "lucide-react";
import { FinancialPanelBar } from "./financial-panel-parts";
import { cn } from "../lib/utils";
import { typography } from "../lib/typography";

interface ListGroup {
  key: string;
  label: string;
  color?: string;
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
  group?: ListGroup;
  subgroup?: ListGroup;
  onOpen?: () => void;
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

const pageSize = 20;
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
}: {
  label: string;
  items: readonly RankedDetailItem[];
  empty?: ReactNode;
}) {
  const [limit, setLimit] = useState(pageSize);
  const [collapsed, setCollapsed] = useState<{
    itemsKey: string;
    keys: ReadonlySet<string>;
  }>({ itemsKey: "", keys: new Set() });
  const list = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const id = useId();
  // New search/filter results start expanded so matching records stay visible.
  const itemsKey = JSON.stringify(
    items.map((item) => [item.group?.key, item.subgroup?.key, item.id]),
  );
  const collapsedKeys =
    collapsed.itemsKey === itemsKey ? collapsed.keys : new Set<string>();
  const toggleGroup = (key: string) => {
    setCollapsed((current) => {
      const keys = new Set(current.itemsKey === itemsKey ? current.keys : []);
      if (keys.has(key)) keys.delete(key);
      else keys.add(key);
      return { itemsKey, keys };
    });
  };

  if (!items.length) return empty;

  const ranked = groupItems(items, "group").map(([key, group]) => ({
    key,
    label: group.label,
    color: group.color,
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
      <div
        ref={list}
        id={id}
        role="group"
        aria-label={label}
        className="space-y-6 sm:grid sm:grid-cols-[fit-content(50%)_minmax(0,1fr)_max-content] sm:gap-x-3 sm:gap-y-6 sm:space-y-0"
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
                <button
                  type="button"
                  data-ranked-list-group-heading=""
                  aria-expanded={!groupCollapsed}
                  aria-controls={groupContentId}
                  onClick={() => toggleGroup(groupKey)}
                  className={cn(
                    typography.subTitle,
                    "sm:col-span-full flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 border-s-4 px-3 py-3 text-start hover:brightness-95 focus-visible:outline-2 focus-visible:outline-un-blue",
                  )}
                  style={{
                    borderInlineStartColor:
                      group.color ?? "var(--color-border)",
                    backgroundColor: group.color
                      ? `color-mix(in srgb, ${group.color} 8%, var(--color-background))`
                      : "var(--color-muted)",
                  }}
                >
                  <span className="min-w-0 break-words">{group.label}</span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className={cn(
                      "size-4 shrink-0",
                      groupCollapsed && "-rotate-90 rtl:rotate-90",
                    )}
                  />
                </button>
              )}
              <div
                id={groupContentId}
                hidden={groupCollapsed}
                className={cn(
                  !groupCollapsed && columnLayout,
                  group.label && "ms-3 border-s ps-1 max-[359px]:ms-1.5 sm:ms-4 sm:ps-2",
                )}
                style={
                  group.color
                    ? {
                        borderInlineStartColor: `color-mix(in srgb, ${group.color} 30%, var(--color-background))`,
                      }
                    : undefined
                }
              >
                {!groupCollapsed &&
                  group.subgroups.map((subgroup, subgroupIndex) => {
                    if (remaining <= 0) return null;
                    const subgroupKey = JSON.stringify([
                      group.key,
                      subgroup.key,
                    ]);
                    const subgroupCollapsed = collapsedKeys.has(subgroupKey);
                    const subgroupContentId = `${groupContentId}-subgroup-${subgroupIndex}`;
                    const visible = subgroupCollapsed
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
                                subgroupCollapsed && "-rotate-90 rtl:rotate-90",
                              )}
                            />
                          </button>
                        )}
                        <ol
                          id={subgroupContentId}
                          hidden={subgroupCollapsed}
                          role="list"
                          aria-label={subgroup.label ?? group.label ?? label}
                          className={cn(
                            "divide-y border-b",
                            !subgroupCollapsed && columnLayout,
                            subgroup.label &&
                              "ms-3 border-s ps-1 max-[359px]:ms-1.5 sm:ms-4 sm:ps-2",
                          )}
                        >
                          {visible.map((item) => {
                            const Element = item.onOpen ? "button" : "div";
                            const percent =
                              (Math.max(0, item.amount) / max) * 100;
                            const color = item.color ?? "var(--color-un-blue)";
                            return (
                              <li key={item.id} className={columnLayout}>
                                <Element
                                  data-ranked-list-item=""
                                  type={item.onOpen ? "button" : undefined}
                                  tabIndex={item.onOpen ? undefined : -1}
                                  onClick={item.onOpen}
                                  className={cn(
                                    "flex min-h-11 w-full flex-wrap items-start gap-x-2 gap-y-1.5 px-3 py-2 text-start text-sm focus-visible:outline-2 focus-visible:outline-un-blue sm:items-center sm:gap-3",
                                    columnLayout,
                                    item.onOpen &&
                                      "cursor-pointer hover:bg-muted",
                                  )}
                                >
                                  {/* Narrow nested lists: the amount wraps below
                                      the name rather than squeezing it. */}
                                  <span className="min-w-[min(7rem,100%)] flex-1 break-words">
                                    <span className="block">{item.label}</span>
                                    {item.description && (
                                      <span className="block text-xs text-muted-foreground">
                                        {item.description}
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className="order-last w-full min-w-0 sm:order-none sm:w-auto"
                                  >
                                    <FinancialPanelBar
                                      percent={percent}
                                      color={color}
                                    />
                                  </span>
                                  <span className="w-1/5 max-w-28 min-w-14 shrink-0 text-end font-medium break-words tabular-nums sm:w-auto sm:max-w-none">
                                    {item.value}
                                  </span>
                                </Element>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    );
                  })}
              </div>
            </div>
          );
        })}
      </div>
      {(expandedItemCount > pageSize || limit > pageSize) && (
        <div className="mt-1 flex flex-wrap gap-x-4">
          {expandedItemCount > limit && (
            <button
              ref={more}
              type="button"
              aria-controls={id}
              className={textAction}
              onClick={() => {
                setLimit(limit + pageSize);
                requestAnimationFrame(() =>
                  list.current
                    ?.querySelectorAll<HTMLElement>("[data-ranked-list-item]")
                    [limit]?.focus(),
                );
              }}
            >
              Show more ({expandedItemCount - limit} remaining)
            </button>
          )}
          {limit > pageSize && (
            <button
              type="button"
              aria-controls={id}
              className={textAction}
              onClick={() => {
                setLimit(pageSize);
                requestAnimationFrame(() =>
                  (
                    more.current ??
                    list.current?.querySelector<HTMLElement>("button")
                  )?.focus(),
                );
              }}
            >
              Show less
            </button>
          )}
        </div>
      )}
    </>
  );
}

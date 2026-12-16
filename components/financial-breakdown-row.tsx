"use client";

import type { ReactNode } from "react";
import { ChevronRight, Info } from "lucide-react";
import { Tooltip } from "./tooltip";
import { cn } from "../lib/utils";

export interface FinancialBreakdownRowProps {
  label: string;
  badge?: ReactNode;
  value: ReactNode;
  bar: ReactNode;
  tooltip: ReactNode;
  interactiveTooltip?: boolean;
  depth?: number;
  expanded?: boolean;
  onToggle?: () => void;
  /**
   * What the toggle opens. "parts" (default): rows below this one in the
   * hierarchy, drawn with a chevron. "details": facts about this row only,
   * such as its funding split and sources, drawn with an info icon, so that
   * readers do not expect lower levels.
   */
  toggleKind?: "parts" | "details";
  /** The id of the element that the toggle shows. */
  controls?: string;
  children?: ReactNode;
}

/** Compact hierarchy row; callers retain financial calculations and tree state. */
export function FinancialBreakdownRow({
  label,
  badge,
  value,
  bar,
  tooltip,
  interactiveTooltip = false,
  depth = 0,
  expanded,
  onToggle,
  toggleKind = "parts",
  controls,
  children,
}: FinancialBreakdownRowProps) {
  const Row = onToggle ? "button" : "div";
  return (
    <li>
      <div style={{ paddingInlineStart: `${depth * 0.75}rem` }}>
        <Tooltip width={380} content={tooltip} interactive={interactiveTooltip}>
          <Row
            type={onToggle ? "button" : undefined}
            tabIndex={onToggle ? undefined : 0}
            aria-expanded={onToggle ? expanded : undefined}
            aria-controls={onToggle && expanded ? controls : undefined}
            onClick={onToggle}
            className={cn(
              "text-xs font-normal",
              "group grid min-h-8 w-full min-w-0 grid-cols-[1.5rem_minmax(0,1fr)_4rem_5.5rem] items-center gap-x-2 rounded-sm px-1 py-0.5 text-start hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue sm:grid-cols-[1.5rem_minmax(0,1fr)_5rem_6rem] sm:gap-x-3",
            )}
          >
            {onToggle ? (
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-un-blue/10 text-un-blue group-hover:bg-un-blue group-hover:text-un-white">
                {toggleKind === "details" ? (
                  <Info aria-hidden="true" className="size-3.5" />
                ) : (
                  <ChevronRight
                    aria-hidden="true"
                    className={cn(
                      "size-4 transition-transform",
                      expanded && "rotate-90",
                    )}
                  />
                )}
              </span>
            ) : (
              <span className="size-6" aria-hidden="true" />
            )}
            <span className="flex min-w-0 items-center gap-1.5 leading-tight text-foreground">
              {badge}
              <span className="truncate">{label}</span>
            </span>
            {bar}
            <span
              className="justify-self-end text-xs whitespace-nowrap text-foreground tabular-nums"
            >
              {value}
            </span>
          </Row>
        </Tooltip>
      </div>
      {expanded && children}
    </li>
  );
}

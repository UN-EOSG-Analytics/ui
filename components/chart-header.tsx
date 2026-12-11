import * as React from "react";
import { cn } from "../lib/utils";
import { typography } from "../lib/typography";

export interface ChartHeaderProps {
  yearControl?: React.ReactNode;
  controls?: React.ReactNode;
  controlsClassName?: string;
  search?: React.ReactNode;
  summaries?: readonly {
    key: string;
    label: React.ReactNode;
    value: React.ReactNode;
  }[];
}
/** Shared reading order: controls, year, search, then right-aligned totals. */
export function ChartHeader({
  yearControl,
  controls,
  controlsClassName,
  search,
  summaries = [],
}: ChartHeaderProps) {
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <div
        className={cn(
          // Controls keep their natural width; when they and the totals do
          // not fit on one row, the totals move below instead of squeezing
          // (and wrapping) the controls.
          "flex w-full max-w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto sm:flex-[1_0_auto]",
          controlsClassName,
        )}
      >
        {controls}
        {yearControl}
        {search}
      </div>
      {summaries.length > 0 && (
        <dl className="ms-auto flex flex-wrap items-end justify-end gap-x-6 gap-y-2">
          {summaries.map((summary) => (
            <div key={summary.key} className="min-w-0 text-end">
              <dt className={typography.meta}>{summary.label}</dt>
              <dd className={cn(typography.chartTotal, "tabular-nums")}>
                {summary.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

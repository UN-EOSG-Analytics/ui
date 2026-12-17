"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { ArrowRight, ChevronDown } from "lucide-react";
import { typography } from "../lib/typography";
import { cn } from "../lib/utils";

/** Existing portal section hierarchy, kept separate from the fixed record header. */
export function FinancialPanelHeading({
  children,
  controls,
  subheading = false,
  className,
}: {
  children: React.ReactNode;
  controls?: React.ReactNode;
  subheading?: boolean;
  className?: string;
}) {
  const Tag = subheading ? "h4" : "h3";
  return (
    <div className={cn("flex items-center justify-between gap-2", className)}>
      <Tag
        className={cn(
          // Panel sections stay below the drawer title; subsections stay
          // below sections. Hierarchy comes from weight, not large sizes.
          subheading
            ? "text-sm font-semibold text-foreground"
            : typography.subTitle,
          "normal-case",
        )}
      >
        {children}
      </Tag>
      {controls}
    </div>
  );
}

/** A headline metric: a plain label and an emphasized figure, smaller than any heading. */
export function FinancialPanelTotalRow({
  label,
  value,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="min-w-0 text-gray-700">{label}</span>
      <span className="shrink-0 text-end font-semibold tabular-nums text-foreground">
        {value}
      </span>
    </div>
  );
}

/** The caller supplies the scale; signed amounts remain visible even without a positive bar. */
export function FinancialPanelBreakdownRow({
  label,
  value,
  percent,
  color,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  percent?: number;
  color?: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_5rem] items-center gap-3">
      <div className={cn(typography.caption, "min-w-0 text-foreground")}>
        {label}
      </div>
      <FinancialPanelBar percent={percent ?? 0} color={color} />
      <div
        className={cn(
          typography.caption,
          "text-end tabular-nums text-foreground",
        )}
      >
        {value}
      </div>
    </div>
  );
}

export interface FinancialPanelYearSelectorProps {
  years: readonly number[];
  selected: number;
  onChange: (year: number) => void;
  variant?: "underline" | "pill";
  label: string;
  pending?: boolean;
  pendingLabel?: string;
  formatLabel?: (year: number) => string;
}
export interface FinancialPanelPeriodOption {
  value: string;
  label: string;
  /** Muted second line in the list, e.g. the months of a financial year or a status date. */
  description?: string;
  /** Shown in the list but not selectable, e.g. a year without data on this page. */
  disabled?: boolean;
}
export interface FinancialPanelPeriodSelectorProps {
  options: readonly FinancialPanelPeriodOption[];
  selected: string;
  onChange: (value: string) => void;
  variant?: "underline" | "pill";
  label: string;
  pending?: boolean;
  pendingLabel?: string;
}

export function FinancialPanelYearSelector({
  years,
  selected,
  onChange,
  formatLabel = String,
  ...props
}: FinancialPanelYearSelectorProps) {
  return (
    <FinancialPanelPeriodSelector
      {...props}
      options={years.map((year) => ({
        value: String(year),
        label: formatLabel(year),
      }))}
      selected={String(selected)}
      onChange={(value) => onChange(Number(value))}
    />
  );
}

export function FinancialPanelPeriodSelector({
  options,
  selected,
  onChange,
  label,
  pending,
  pendingLabel,
  variant = "underline",
}: FinancialPanelPeriodSelectorProps) {
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const [portalContainer, setPortalContainer] = React.useState<HTMLElement | null>(null);
  const handleOpenChange = (next: boolean) => {
    if (next) {
      // Keep popup scrolling inside the modal's scroll lock.
      setPortalContainer(trigger.current?.closest<HTMLElement>('[role="dialog"][aria-modal="true"]') ?? null);
    }
    setOpen(next);
  };
  return (
    <div className="flex items-center gap-2">
      <Popover.Root open={open} onOpenChange={handleOpenChange} modal={false}>
        <Popover.Trigger asChild>
          <button
            ref={trigger}
            type="button"
            aria-label={label}
            className={cn(
              typography.meta,
              "inline-flex min-h-11 shrink-0 items-center gap-1 transition-colors sm:min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-un-blue/50",
              variant === "pill"
                ? "h-8 rounded-full bg-secondary px-3 text-muted-foreground hover:bg-muted hover:text-foreground"
                : "border-b border-gray-400 text-gray-600 hover:text-foreground",
            )}
          >
            <span className="font-medium">
              {options.find((option) => option.value === selected)?.label ??
                selected}
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform",
                open && "rotate-180",
              )}
            />
          </button>
        </Popover.Trigger>
        <Popover.Portal container={portalContainer ?? undefined}>
          <Popover.Content
            align="start"
            sideOffset={4}
            className="z-[100] max-h-[var(--radix-popover-content-available-height)] min-w-20 overflow-y-auto overscroll-contain rounded-md border border-border bg-white p-1 shadow-md"
          >
            <div className="flex flex-col">
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  disabled={option.disabled}
                  aria-pressed={option.value === selected}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    typography.body,
                    "flex min-h-11 flex-col justify-center rounded px-3 py-1.5 text-start sm:min-h-0",
                    option.value === selected
                      ? "bg-secondary font-medium text-foreground"
                      : option.disabled
                        ? "cursor-not-allowed text-gray-400"
                        : "text-gray-600 hover:bg-muted",
                  )}
                >
                  <span>{option.label}</span>
                  {option.description && (
                    <span
                      className={cn(
                        typography.caption,
                        "font-normal",
                        option.disabled && "text-gray-400",
                      )}
                    >
                      {option.description}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {pending && (
        <span role="status" className={typography.caption}>
          {pendingLabel}
        </span>
      )}
    </div>
  );
}

/** Caller supplies financial scaling and formatting, including negative-amount policy. */
export function FinancialPanelBar({
  percent,
  color,
  segments,
}: {
  percent: number;
  color?: string;
  segments?: readonly { id: string; percent: number; color: string }[];
}) {
  return (
    <span className="flex flex-1 flex-col gap-px">
      <span
        className="flex h-2 overflow-hidden rounded-sm"
        style={{
          width: `${Math.max(0, Math.min(100, percent))}%`,
          backgroundColor: color,
        }}
      >
        {segments?.map((s) => (
          <span
            key={s.id}
            className="transition-all"
            style={{
              width: `${Math.max(0, s.percent)}%`,
              backgroundColor: s.color,
            }}
          />
        ))}
      </span>
    </span>
  );
}

export function FinancialPanelRankedRow({
  label,
  title,
  value,
  onClick,
  href,
  onOpen,
  openLabel,
  linkProps,
  badge,
  children,
  labelClassName,
}: {
  label: string;
  title?: string;
  value: React.ReactNode;
  /** @deprecated Use `href`: a row that opens a view is a link. */
  onClick?: () => void;
  /**
   * Link mode: the row opens the item's own view, such as its detail panel.
   * The whole row (label, bar, amount) is one link with a trailing arrow, as
   * in the link mode of FinancialBreakdownRow. `null` keeps the arrow column
   * empty for a row of the same list that has no view: no link.
   * The children must not hold other controls.
   */
  href?: string | null;
  /** Called on a plain click of the link (the caller may prevent default). */
  onOpen?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  /** Screen-reader text at the end of the link name, e.g. "open details". */
  openLabel?: string;
  /** Extra attributes for the link, e.g. a data key to find it again. */
  linkProps?: Record<`data-${string}`, string>;
  badge?: React.ReactNode;
  children: React.ReactNode;
  labelClassName?: string;
}) {
  if (href !== undefined) {
    const content = (
      <>
        <span
          title={title ?? label}
          className={cn(
            "text-xs font-normal",
            // Touch has no hover title: long names wrap there.
            "w-24 shrink-0 break-words text-start text-foreground sm:truncate",
            href !== null && "group-hover:text-un-blue-text group-hover:underline",
            labelClassName,
          )}
        >
          {label}
        </span>
        {badge}
        {children}
        <span
          className={cn(
            typography.caption,
            "w-16 shrink-0 text-end text-gray-500",
          )}
        >
          {value}
          {href !== null && openLabel && (
            <span className="sr-only"> {openLabel}</span>
          )}
        </span>
        {href !== null ? (
          <ArrowRight
            aria-hidden="true"
            className="size-3.5 shrink-0 text-gray-400 group-hover:text-un-blue rtl:-scale-x-100"
          />
        ) : (
          <span aria-hidden="true" className="w-3.5 shrink-0" />
        )}
      </>
    );
    const className =
      // As compact as rows without links; a touch target on small screens.
      "group -mx-1 flex min-h-11 w-[calc(100%+0.5rem)] items-center gap-2 rounded-sm px-1 no-underline sm:min-h-0";
    return href === null ? (
      <div className={className}>{content}</div>
    ) : (
      <a
        href={href}
        onClick={onOpen}
        {...linkProps}
        className={cn(
          className,
          "hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-un-blue",
        )}
      >
        {content}
      </a>
    );
  }
  const Row = badge && onClick ? "button" : "div";
  return (
    <Row
      onClick={badge ? onClick : undefined}
      className={cn(
        "flex w-full items-center gap-2",
        badge && onClick && "group rounded hover:bg-muted",
      )}
    >
      {onClick && !badge ? (
        <button
          type="button"
          onClick={onClick}
          title={title ?? label}
          className={cn(
            "text-xs font-normal",
            "min-h-11 w-24 shrink-0 break-words text-start text-foreground hover:text-un-blue-text hover:underline sm:min-h-0 sm:truncate",
            labelClassName,
          )}
        >
          {label}
        </button>
      ) : (
        <span
          title={title ?? label}
          className={cn(
            "text-xs font-normal",
            "w-24 shrink-0 truncate text-start text-foreground group-hover:text-un-blue-text group-hover:underline",
            labelClassName,
          )}
        >
          {label}
        </span>
      )}
      {badge}
      {children}
      <div
        className={cn(
          typography.caption,
          "w-16 shrink-0 text-end text-gray-500",
        )}
      >
        {value}
      </div>
    </Row>
  );
}

export function FinancialPanelGoalBadge({
  label,
  color,
}: {
  label: string;
  color: string;
}) {
  return (
    <span
      className={cn(
        typography.micro,
        "flex size-5 shrink-0 items-center justify-center rounded font-bold text-white",
      )}
      style={{
        backgroundColor: color,
        fontSize: "calc(var(--text-micro) + 0.0625rem)",
        lineHeight: "var(--text-micro--line-height)",
      }}
    >
      {label}
    </span>
  );
}

export function FinancialPanelSection({
  heading,
  hint,
  children,
}: {
  heading: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-4">
      <FinancialPanelHeading subheading className="mb-2">
        {heading}
      </FinancialPanelHeading>
      {hint && <div className={cn(typography.caption, "mb-2")}>{hint}</div>}
      {children}
    </section>
  );
}

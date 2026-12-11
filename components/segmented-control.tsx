"use client";

import * as React from "react";
import { cn } from "../lib/utils";
import { typography } from "../lib/typography";
import { Tooltip } from "./tooltip";

export interface SegmentedControlProps {
  label: string;
  options: readonly {
    value: string;
    label: string;
    disabled?: boolean;
    description?: string;
    /** Shown instead of the label with `iconOnly`; the label stays the accessible name and tooltip. */
    icon?: React.ReactNode;
  }[];
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  borderless?: boolean;
  /** Icons only, for choices of presentation (such as Chart / List) rather than content. */
  iconOnly?: boolean;
}

/** Shared single-choice presentation for two or more options. */
export function SegmentedControl({
  label,
  options,
  value,
  onValueChange,
  disabled = false,
  borderless = false,
  iconOnly = false,
}: SegmentedControlProps) {
  const name = React.useId();
  return (
    <fieldset
      disabled={disabled}
      className={cn(
        // Keep the full width beside other controls; wrap only when the
        // control is wider than its container. Wrapped options then fill
        // their rows (`flex-auto` below), so the control reads as a grid.
        "m-0 inline-flex max-w-full min-w-0 shrink-0 flex-wrap rounded-md p-0.5",
        // Presentation choices (icons) are quieter than content choices.
        iconOnly ? "bg-transparent" : "bg-secondary",
        !borderless && "border border-border",
      )}
    >
      <legend className="sr-only">{label}</legend>
      {options.map((option) => {
        const choice = (
          <label className="relative flex-auto cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              disabled={option.disabled}
              onChange={() => onValueChange(option.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                typography.caption,
                "block rounded-sm px-3 py-1 text-center pointer-coarse:py-2 text-gray-600 peer-checked:bg-un-white peer-checked:text-foreground peer-checked:shadow-sm peer-checked:font-medium peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-un-blue peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
                // After the base classes, so that `flex` and the size win.
                iconOnly && "flex size-7 items-center justify-center px-0 py-0 pointer-coarse:size-9 pointer-coarse:py-0 [&_svg]:size-4",
              )}
            >
              {iconOnly && option.icon ? (
                <>
                  {option.icon}
                  <span className="sr-only">{option.label}</span>
                </>
              ) : (
                option.label
              )}
            </span>
          </label>
        );
        const tip = option.description ?? (iconOnly ? option.label : undefined);
        return tip ? (
          <Tooltip key={option.value} content={tip}>
            {choice}
          </Tooltip>
        ) : (
          <React.Fragment key={option.value}>{choice}</React.Fragment>
        );
      })}
    </fieldset>
  );
}

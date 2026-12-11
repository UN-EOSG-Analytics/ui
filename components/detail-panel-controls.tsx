"use client";

import * as React from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { useDetailPanelExpansion } from "./detail-panel-expansion";
import { cn } from "../lib/utils";

interface DetailPanelActionBase {
  label: string;
  title?: string;
  icon: React.ReactNode;
  disabled?: boolean;
  pressed?: boolean;
}

export type DetailPanelAction = DetailPanelActionBase &
  (
    | { href: string; onClick?: React.MouseEventHandler<HTMLAnchorElement> }
    | { href?: never; onClick: () => void }
  );

interface DetailPanelControlsProps {
  close: DetailPanelAction;
  share?: DetailPanelAction;
  expand?: DetailPanelAction;
  /** In-place resizing when nested inside DetailPanelExpansion. */
  resize?: { expandLabel: string; collapseLabel: string };
  className?: string;
}

function DetailPanelControl({
  action,
  className: extraClassName,
}: {
  action: DetailPanelAction;
  className?: string;
}) {
  const className = cn(
    "flex size-11 shrink-0 sm:size-8 cursor-pointer items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-un-blue/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
    extraClassName,
  );
  if (action.href !== undefined && !action.disabled) {
    return (
      <a
        href={action.href}
        onClick={action.onClick}
        aria-label={action.label}
        title={action.title ?? action.label}
        className={className}
      >
        {action.icon}
      </a>
    );
  }
  return (
    <button
      type="button"
      aria-label={action.label}
      title={action.title ?? action.label}
      aria-pressed={action.pressed}
      disabled={action.disabled}
      onClick={action.href === undefined ? action.onClick : undefined}
      className={className}
    >
      {action.icon}
    </button>
  );
}

/** Canonical panel controls: optional share, optional expand, required close. */
export function DetailPanelControls({
  close,
  share,
  expand,
  resize,
  className,
}: DetailPanelControlsProps) {
  const expansion = useDetailPanelExpansion();
  const expandAction =
    expand ??
    (resize && expansion
      ? {
          label: expansion.expanded ? resize.collapseLabel : resize.expandLabel,
          onClick: expansion.toggle,
          pressed: expansion.expanded,
          icon: expansion.expanded ? (
            <Minimize2 aria-hidden className="size-4" />
          ) : (
            <Maximize2 aria-hidden className="size-4" />
          ),
        }
      : undefined);
  return (
    <div className={cn("flex shrink-0 items-center gap-2 pe-1", className)}>
      {share && <DetailPanelControl action={share} />}
      {/* Below 640px the panel already fills the screen. */}
      {expandAction && (
        <DetailPanelControl action={expandAction} className="max-sm:hidden" />
      )}
      <DetailPanelControl action={close} />
    </div>
  );
}

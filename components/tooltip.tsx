"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "../lib/utils";
import { typography } from "../lib/typography";

export interface TooltipProps {
  children: React.ReactElement;
  content: React.ReactNode;
  /** Maximum width; short content stays compact and long content wraps. */
  width?: number;
  disabled?: boolean;
  interactive?: boolean;
  /**
   * Interactive only. "activates": a tap on the trigger runs its own action
   * (such as opening details), so touch never opens the tooltip. "toggles"
   * (default): a tap opens or closes the tooltip.
   */
  touch?: "toggles" | "activates";
}

/** Shared explanation tooltip with the portal's Radix positioning and appearance. */
export function Tooltip({
  children,
  content,
  width = 250,
  disabled = false,
  interactive = false,
  touch = "toggles",
}: TooltipProps) {
  if (disabled) return children;
  if (interactive)
    return (
      <InteractiveTooltip content={content} width={width} touch={touch}>
        {children}
      </InteractiveTooltip>
    );
  return (
    <TooltipPrimitive.Provider delayDuration={200} skipDelayDuration={100}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="top"
            align="center"
            sideOffset={4}
            collisionPadding={16}
            className={cn(
              typography.caption,
              "z-[100] rounded-md border border-border bg-un-white px-3 py-1.5 text-un-black shadow-lg animate-in fade-in-0 zoom-in-95",
            )}
            style={{
              width: "max-content",
              maxWidth: `min(${width}px, calc(100vw - 2rem))`,
            }}
          >
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

// Hover behaviour shared by all interactive tooltips on the page:
// - a short delay before a hover opens one, so a pointer that passes over a
//   list (or a list that scrolls under a still pointer) opens nothing;
// - at most one open at a time;
// - scrolling closes a tooltip that hover opened, and does not keep it open
//   when it moves under the pointer.
const HOVER_OPEN_DELAY_MS = 300;
const SCROLL_QUIET_MS = 200;
let lastScroll = 0;
let closeActive: (() => void) | null = null;
// The open panel: scrolling inside it is reading it, not leaving it.
let activePanel: HTMLElement | null = null;
let scrollListening = false;
function listenForScroll() {
  if (scrollListening || typeof window === "undefined") return;
  scrollListening = true;
  const onScroll = (event: Event) => {
    if (event.target instanceof Node && activePanel?.contains(event.target))
      return;
    lastScroll = Date.now();
    closeActive?.();
  };
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  window.addEventListener("wheel", onScroll, { capture: true, passive: true });
}
const scrolledRecently = () => Date.now() - lastScroll < SCROLL_QUIET_MS;

/** Non-modal hover disclosure for source links, with Tab access from the trigger. */
function InteractiveTooltip({
  children,
  content,
  width,
  touch,
}: Pick<TooltipProps, "children" | "content"> & {
  width: number;
  touch: "toggles" | "activates";
}) {
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLElement | null>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // Touch taps send emulated mouse and focus events; do not open for them.
  const lastPointerType = React.useRef<string | null>(null);
  const id = React.useId();
  const openTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const cancelOpen = React.useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    openTimer.current = null;
  }, []);
  const close = React.useCallback(() => {
    cancelOpen();
    cancelClose();
    setOpen(false);
  }, [cancelOpen, cancelClose]);
  const show = React.useCallback(
    (hover: boolean) => {
      if (closeActive !== close) closeActive?.();
      activePanel = null;
      closeActive = hover
        ? close
        : () => {
            // Scrolling does not close a tooltip opened from the keyboard.
          };
      setOpen(true);
    },
    [close],
  );
  const openSoon = (target: HTMLElement) => {
    if (open || openTimer.current) return;
    openTimer.current = setTimeout(() => {
      openTimer.current = null;
      if (scrolledRecently() || !target.matches(":hover")) return;
      trigger.current = target;
      show(true);
    }, HOVER_OPEN_DELAY_MS);
  };
  React.useEffect(() => {
    listenForScroll();
    return () => {
      cancelClose();
      cancelOpen();
      if (closeActive === close) {
        closeActive = null;
        activePanel = null;
      }
    };
  }, [cancelClose, cancelOpen, close]);
  const closeLater = () => {
    cancelClose();
    timer.current = setTimeout(() => {
      if (!panel.current?.contains(document.activeElement)) setOpen(false);
    }, 250);
  };
  const child = children as React.ReactElement<
    React.HTMLAttributes<HTMLElement>
  >;
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Anchor asChild>
        {React.cloneElement(child, {
          id: child.props.id ?? id,
          "aria-haspopup": "dialog",
          "aria-expanded": open,
          onPointerEnter: (event) => {
            child.props.onPointerEnter?.(event);
            lastPointerType.current = event.pointerType;
          },
          onPointerDown: (event) => {
            child.props.onPointerDown?.(event);
            lastPointerType.current = event.pointerType;
          },
          onClick: (event) => {
            child.props.onClick?.(event);
            cancelClose();
            if (lastPointerType.current === "touch" && touch === "toggles") {
              trigger.current = event.currentTarget;
              if (open) close();
              else show(false);
              return;
            }
            // Activation opens details; the preview must not stay on top.
            if (touch === "activates") setOpen(false);
          },
          onMouseEnter: (event) => {
            child.props.onMouseEnter?.(event);
            if (lastPointerType.current === "touch") return;
            cancelClose();
            openSoon(event.currentTarget);
          },
          onMouseMove: (event) => {
            child.props.onMouseMove?.(event);
            // A pointer that rests on the trigger after a scroll.
            if (lastPointerType.current === "touch") return;
            openSoon(event.currentTarget);
          },
          onMouseLeave: (event) => {
            child.props.onMouseLeave?.(event);
            cancelOpen();
            closeLater();
          },
          onFocus: (event) => {
            child.props.onFocus?.(event);
            if (lastPointerType.current === "touch") return;
            // Focus from a mouse click is not a keyboard request.
            if (!event.currentTarget.matches(":focus-visible")) return;
            trigger.current = event.currentTarget;
            cancelClose();
            show(false);
          },
          onBlur: (event) => {
            child.props.onBlur?.(event);
            closeLater();
          },
          onKeyDown: (event) => {
            child.props.onKeyDown?.(event);
            lastPointerType.current = null;
            if (event.defaultPrevented) return;
            if (event.key === "Escape") {
              cancelClose();
              setOpen(false);
            }
            if (open && event.key === "Tab" && !event.shiftKey) {
              const link = panel.current?.querySelector<HTMLElement>(
                'a[href], button:not([disabled]), [tabindex="0"]',
              );
              if (link) {
                event.preventDefault();
                link.focus();
              }
            }
          },
        })}
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          ref={(node) => {
            panel.current = node;
            if (node) activePanel = node;
          }}
          aria-labelledby={child.props.id ?? id}
          side="top"
          align="center"
          sideOffset={4}
          collisionPadding={16}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onFocusOutside={(event) => {
            // Anchor is intentionally not a Popover.Trigger: clicking a chart
            // tile must still open its sidebar. Keep focus on that anchor from
            // being treated as an outside dismissal by Radix.
            if (
              event.target instanceof Node &&
              trigger.current?.contains(event.target)
            ) {
              event.preventDefault();
            }
          }}
          onMouseEnter={() => {
            // A panel that scrolls under a still pointer does not stay open.
            if (!scrolledRecently()) cancelClose();
          }}
          onMouseMove={cancelClose}
          onMouseLeave={closeLater}
          onFocusCapture={cancelClose}
          onBlurCapture={closeLater}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") {
              event.preventDefault();
              trigger.current?.focus();
              setOpen(false);
            } else if (event.key === "Tab") {
              const links = Array.from(
                panel.current?.querySelectorAll<HTMLElement>(
                  'a[href], button:not([disabled]), [tabindex="0"]',
                ) ?? [],
              );
              if (event.shiftKey && document.activeElement === links[0]) {
                event.preventDefault();
                trigger.current?.focus();
              } else if (
                !event.shiftKey &&
                document.activeElement === links.at(-1)
              ) {
                // The panel is portalled at the end of the document. Continue
                // from the originating chart item rather than the portal.
                const tabbables = Array.from(
                  document.querySelectorAll<HTMLElement>(
                    "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]",
                  ),
                ).filter(
                  (element) =>
                    element.tabIndex >= 0 &&
                    element.getClientRects().length > 0 &&
                    !element.closest("[inert]") &&
                    !panel.current?.contains(element),
                );
                const index = trigger.current
                  ? tabbables.indexOf(trigger.current)
                  : -1;
                const next = index >= 0 ? tabbables[index + 1] : undefined;
                if (next) {
                  event.preventDefault();
                  next.focus();
                  setOpen(false);
                }
              }
            }
          }}
          className={cn(
            typography.caption,
            "z-[100] overflow-auto rounded-md border border-border bg-un-white px-3 py-2 text-un-black shadow-lg",
          )}
          style={{
            width: "max-content",
            maxWidth: `min(${width}px, calc(100vw - 2rem))`,
            maxHeight: "var(--radix-popover-content-available-height)",
          }}
        >
          {content}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

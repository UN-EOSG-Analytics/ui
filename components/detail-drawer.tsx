"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { DetailPanelExpansion } from "./detail-panel-expansion";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type Ref,
  type RefObject,
} from "react";
import { cn } from "../lib/utils";

type DetailDrawerProps = Pick<
  ComponentProps<typeof Dialog.Content>,
  "aria-busy" | "children" | "className"
> & {
  titleId: string;
  onClose: () => void;
  ref?: Ref<HTMLDivElement>;
  swipeToClose?: boolean;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  /**
   * "responsive": from `sideQuery` up, a non-modal side panel (no overlay,
   * `complementary` region) that pushes the page: it sets
   * `data-detail-panel="side"` on <html>, and the product narrows its layout
   * by `--detail-panel-width`. Below, the modal drawer. Default "modal".
   */
  layout?: "modal" | "responsive";
  sideQuery?: string;
  /** Side mode: text of the skip control that returns focus to the chart. */
  returnFocusLabel?: string;
};

const DEFAULT_SIDE_QUERY = "(min-width: 1024px)";
let openSidePanels = 0;
// When one side panel replaces another (a remount on a tile switch), focus
// stays where the user is instead of jumping into the new panel.
let lastSidePanelUnmount = -Infinity;
/** Releases the hold of holdSidePanelSpace, if any. */
let releaseHold: (() => void) | null = null;

/**
 * Keep the space of the open side panel while one panel replaces another
 * whose content loads first: the page does not widen and narrow again in the
 * gap. The next side panel that opens ends the hold, or `timeoutMs` does.
 * Does nothing when no side panel is open (a modal drawer pushes nothing).
 */
export function holdSidePanelSpace(timeoutMs = 3000) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (root.dataset.detailPanel !== "side") return;
  releaseHold?.();
  openSidePanels += 1;
  const timer = window.setTimeout(() => release(), timeoutMs);
  const release = () => {
    if (releaseHold !== release) return;
    releaseHold = null;
    window.clearTimeout(timer);
    openSidePanels -= 1;
    if (openSidePanels === 0) delete root.dataset.detailPanel;
  };
  releaseHold = release;
}

/** End a hold of holdSidePanelSpace now, e.g. when the panel closes. */
export function releaseSidePanelSpace() {
  releaseHold?.();
}

/** Inputs without text: Escape has nothing to clear in them. */
const NON_TEXT_INPUTS = [
  "radio",
  "checkbox",
  "range",
  "button",
  "submit",
  "reset",
  "file",
  "image",
]
  .map((type) => `[type="${type}"]`)
  .join(", ");

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest(
        `input:not(${NON_TEXT_INPUTS}), textarea, select, [contenteditable='true']`,
      ) !== null)
  );
}

function useMediaQuery(query: string, enabled: boolean) {
  const [matches, setMatches] = useState(
    () =>
      enabled &&
      typeof window !== "undefined" &&
      window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (!enabled) return;
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [enabled, query]);
  return enabled && matches;
}

function useSidePanelPush(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    openSidePanels += 1;
    root.dataset.detailPanel = "side";
    // The panel that a hold waited for is open: it keeps the space now.
    releaseHold?.();
    return () => {
      openSidePanels -= 1;
      lastSidePanelUnmount = performance.now();
      if (openSidePanels === 0) delete root.dataset.detailPanel;
    };
  }, [active]);
}

/** Modal (or responsive side) behavior shared by the financial detail panels. */
export function DetailDrawer({
  titleId,
  onClose,
  className,
  swipeToClose,
  restoreFocusRef,
  layout = "modal",
  sideQuery = DEFAULT_SIDE_QUERY,
  returnFocusLabel = "Back to chart",
  children,
  ...content
}: DetailDrawerProps) {
  const origin = useRef<Element | null>(null);
  // Side mode: the user moved focus outside the panel after it opened.
  const movedOutside = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  // Follows resize and rotation. Switching modes remounts the panel content.
  const side = useMediaQuery(sideQuery, layout === "responsive");
  useSidePanelPush(side);
  const panel = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!side) return;
    // Non-modal: the user can move to other tiles while the panel is open.
    // Focus returns to the last control used outside the panel.
    const track = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Element && !panel.current?.contains(target)) {
        origin.current = target;
        movedOutside.current = true;
      }
    };
    document.addEventListener("focusin", track);
    return () => document.removeEventListener("focusin", track);
  }, [side]);
  const setPanel = (node: HTMLDivElement | null) => {
    panel.current = node;
    if (typeof content.ref === "function") content.ref(node);
    else if (content.ref) content.ref.current = node;
  };

  return (
    <DetailPanelExpansion>
      {({ style, expanded }) => (
        <Dialog.Root
          open
          modal={!side}
          onOpenChange={(open) => !open && onClose()}
        >
          <Dialog.Portal>
            {!side && (
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
            )}
            <Dialog.Content
              {...content}
              ref={setPanel}
              style={
                side && !expanded
                  ? {
                      width: "var(--detail-panel-width, 420px)",
                      minWidth: 0,
                      maxWidth: "100%",
                      ...style,
                    }
                  : style
              }
              data-detail-drawer=""
              data-detail-drawer-layout={side ? "side" : "modal"}
              // Modal: Radix sets role="dialog"; an explicit undefined would remove it.
              {...(side ? { role: "complementary" } : {})}
              aria-modal={side ? undefined : "true"}
              onInteractOutside={
                side
                  ? (event) => {
                      // Selecting another tile switches the panel; it does not close it.
                      event.preventDefault();
                    }
                  : undefined
              }
              aria-labelledby={titleId}
              aria-describedby={undefined}
              onEscapeKeyDown={(event) => {
                // Escape in a text field clears or leaves the field, not the panel.
                if (isEditable(event.target)) event.preventDefault();
              }}
              onOpenAutoFocus={(event) => {
                origin.current = document.activeElement;
                if (
                  side &&
                  performance.now() - lastSidePanelUnmount < 100
                ) {
                  event.preventDefault();
                  return;
                }
                const panel = event.target;
                if (panel instanceof HTMLElement) {
                  event.preventDefault();
                  panel.focus({ preventScroll: true });
                }
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                // Radix restores focus asynchronously. A different panel may already be open.
                if (
                  document.querySelector(
                    '[role="dialog"][aria-modal="true"], [data-detail-drawer-layout="side"]',
                  )
                )
                  return;
                // Side mode: the last tile used wins over the first opener.
                const previous =
                  side && movedOutside.current
                    ? origin.current
                    : (restoreFocusRef?.current ?? origin.current);
                if (
                  (previous instanceof HTMLElement ||
                    previous instanceof SVGElement) &&
                  previous !== document.body &&
                  previous.isConnected
                ) {
                  previous.focus({ preventScroll: true });
                  return;
                }
                document
                  .getElementById("main-content")
                  ?.focus({ preventScroll: true });
              }}
              onTouchStart={
                swipeToClose
                  ? (event) => {
                      touchStart.current = null;
                      if (
                        event.touches.length !== 1 ||
                        (event.target instanceof Element &&
                          event.target.closest(
                            "a, button, input, select, [role='slider'], svg",
                          ))
                      )
                        return;
                      const { clientX: x, clientY: y } = event.touches[0];
                      touchStart.current = { x, y };
                    }
                  : undefined
              }
              onTouchCancel={() => {
                touchStart.current = null;
              }}
              onTouchEnd={
                swipeToClose
                  ? (event) => {
                      const start = touchStart.current;
                      touchStart.current = null;
                      if (
                        !start ||
                        event.touches.length ||
                        !event.changedTouches.length
                      )
                        return;
                      const { clientX, clientY } = event.changedTouches[0];
                      const dx = clientX - start.x;
                      if (dx > 64 && dx > Math.abs(clientY - start.y) * 2)
                        onClose();
                    }
                  : undefined
              }
              className={cn(
                "fixed inset-y-0 end-0 z-50 h-dvh max-h-full w-full overscroll-contain bg-background shadow-2xl outline-none",
                className,
                side && "border-s border-border shadow-lg",
              )}
            >
              {side && (
                <button
                  type="button"
                  className="sr-only rounded-md bg-un-white px-3 py-2 text-sm font-medium text-un-blue-text underline ring-2 ring-un-blue focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10"
                  onClick={() => {
                    const target = origin.current;
                    if (
                      (target instanceof HTMLElement ||
                        target instanceof SVGElement) &&
                      target.isConnected
                    )
                      target.focus({ preventScroll: true });
                    else
                      document
                        .getElementById("main-content")
                        ?.focus({ preventScroll: true });
                  }}
                >
                  {returnFocusLabel}
                </button>
              )}
              {children}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </DetailPanelExpansion>
  );
}

export function DrawerTitle({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Title asChild>
      <span className={className}>{children}</span>
    </Dialog.Title>
  );
}

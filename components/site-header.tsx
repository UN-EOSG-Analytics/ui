"use client";

import * as React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, Menu } from "lucide-react";
import { cn } from "../lib/utils";
import { UN_EMBLEM_SRC, UnEmblem } from "./un-logos";

export type HeaderTransparency = "none" | "low" | "high";

const siteHeaderTransparencyClasses: Record<HeaderTransparency, string> = {
  none: "bg-background",
  low: "bg-background/95 backdrop-blur-sm",
  high: "bg-background/95 backdrop-blur-sm supports-backdrop-filter:bg-background/60",
};

export interface NavPage {
  href: string;
  /** Already-translated label. */
  label: string;
  /** One short line under the label in the section panel. */
  description?: string;
  /** Sub-pages, shown indented under the page in the section panel. */
  pages?: { href: string; label: string }[];
}

export interface NavItem {
  href: string;
  /** Already-translated label. Never hardcode copy inside this component. */
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  /**
   * The pages of a section. With pages, the item is not a link but a button
   * that opens a panel of these pages (on hover too, where the device can
   * hover): the reader picks a page, as there is no page for the section.
   */
  pages?: NavPage[];
  /** One plain line about the section, at the top of its panel. */
  description?: string;
}

export interface SiteHeaderProps {
  /**
   * The two halves of the wordmark, kept separate on purpose.
   *
   * Both render at the same size; only the weight differs — bold brand, light
   * descriptor. They are separate props (not one string) because each locale
   * translates them independently, and because the brand half hides on narrow
   * viewports while the descriptor stays.
   *
   * Brand-first regardless of locale grammar: this is a logotype, not a
   * sentence. Pass already-translated strings — e.g. from next-intl
   * `t("header.wordmarkBrand")`.
   */
  brand: string;
  descriptor: string;
  /** Optional status pill, e.g. "Public Preview". Translated by the caller. */
  badge?: React.ReactNode;
  /** Where the lockup links to. */
  href?: string;
  /** Accessible name for the home link. Translated by the caller. */
  homeLabel?: string;
  navItems?: NavItem[];
  /**
   * The currently-active nav href. Passed in rather than read from
   * `usePathname()` so this works with any router — including locale-prefixed
   * routing, where the pathname does not match the href directly.
   */
  activeHref?: string;
  /** The current page's href, to mark it in the section panels. */
  currentHref?: string;
  /** Accessible name for the built-in mobile-menu trigger. Translate it. */
  mobileMenuLabel?: string;
  /**
   * Disable when supplying custom mobile navigation through `children`.
   * Defaults to true whenever `navItems` are present.
   */
  showMobileMenu?: boolean;
  /**
   * `outboard` tucks the emblem into the page margin on wide viewports, so the
   * wordmark aligns with the main column. `inline` keeps it beside the
   * wordmark always. Production uses outboard above ~1400px.
   */
  emblemPlacement?: "inline" | "outboard";
  /**
   * Distance from the container's left edge back to the emblem, for the
   * outboard variant. Depends on the app's own page padding, so it is a
   * parameter: `lg:px-16` (64px) − the 7.26px lockup gap = 56.74px.
   */
  outboardOffset?: string;
  /** Right-hand slot: language pickers, auth links, theme toggle. */
  children?: React.ReactNode;
  className?: string;
  /** Container width/padding, matched to the app's <main> column. */
  containerClassName?: string;
  /** Let the wordmark/badge determine row height while preserving the emblem
   * and menu hit areas. Defaults to true; false restores the spacious layout. */
  compact?: boolean;
  /** Background transparency. Defaults to the original treatment. */
  transparency?: HeaderTransparency;
  /**
   * Optional emblem override for exceptional hosts. The default is bundled,
   * so ordinary consumers do not need to serve a local emblem asset.
   */
  emblemSrc?: string;
}

/** Official UN emblem bundled as a package asset. */
export const DEFAULT_EMBLEM_SRC = UN_EMBLEM_SRC;

/**
 * The UN emblem.
 *
 * Geometry comes from tokens, not literals. The source SVG is 152×127 —
 * 1.198:1 — so at the h-10 (40px) lockup both transcripts and mandates use, it
 * is 47.9px wide. That is why `w-[47.9px]` appears in both codebases; it is
 * derived, not arbitrary, and `--spacing-emblem-w` gives it a name.
 *
 * A plain <img> rather than next/image: it is a fixed-size SVG, so there is no
 * optimisation to gain, and it keeps the package usable outside Next.
 */
function Emblem({ className, src }: { className?: string; src?: string }) {
  return (
    <UnEmblem
      src={src}
      width={152}
      height={127}
      className={cn("h-10 w-emblem-w shrink-0 select-none", className)}
    />
  );
}

/**
 * Shared site header — emblem + wordmark lockup, nav, and a right-hand slot.
 *
 * Extracted from `transcripts/components/site-header.tsx` and
 * `mandates/website/src/components/SiteHeader.tsx`, which had already
 * converged on the same lockup independently: same emblem size, same
 * bold/light wordmark split, same badge treatment. This is that component,
 * once, with the copy lifted out into props.
 */
export function SiteHeader({
  brand,
  descriptor,
  badge,
  href = "/",
  homeLabel,
  navItems = [],
  activeHref,
  currentHref,
  mobileMenuLabel = "Open navigation menu",
  showMobileMenu = true,
  emblemPlacement = "inline",
  outboardOffset = "56.74px",
  children,
  className,
  containerClassName = "max-w-4xl px-8 sm:px-12 lg:max-w-6xl lg:px-16",
  compact = true,
  transparency = "high",
  emblemSrc = DEFAULT_EMBLEM_SRC,
}: SiteHeaderProps) {
  const outboard = emblemPlacement === "outboard";
  const hasMobileMenu = showMobileMenu && navItems.length > 0;
  // Only one section panel is open at a time: opening one closes the other.
  const [openGroup, setOpenGroup] = React.useState<string | null>(null);

  return (
    <header
      data-header-layout={compact ? "compact" : "comfortable"}
      className={cn(
        "sticky top-0 z-40 w-full border-b border-border py-3",
        siteHeaderTransparencyClasses[transparency],
        className,
      )}
    >
      <div
        className={cn(
          "relative mx-auto flex items-center gap-4",
          containerClassName,
        )}
      >
        {/* Outboard emblem: sits in the page margin so the wordmark lines up
            with the main column. Hidden below the breakpoint, where the inline
            copy inside the lockup takes over. */}
        {outboard && (
          <a
            href={href}
            aria-label={homeLabel}
            className="absolute top-1/2 hidden h-10 w-emblem-w -translate-y-1/2 transition-opacity hover:opacity-75 min-[1408px]:block"
            style={{ insetInlineEnd: `calc(100% - ${outboardOffset})` }}
          >
            <Emblem src={emblemSrc} />
          </a>
        )}

        <a
          href={href}
          aria-label={homeLabel}
          className={cn(
            "inline-flex items-center gap-emblem-gap transition-opacity hover:opacity-75",
            compact &&
              "relative ps-[calc(var(--spacing-emblem-w)+var(--spacing-emblem-gap))]",
            compact && outboard && "min-[1408px]:ps-0",
          )}
        >
          <Emblem
            src={emblemSrc}
            className={cn(
              compact && "absolute start-0 top-1/2 -translate-y-1/2",
              outboard && "min-[1408px]:hidden",
            )}
          />
          {/* Mobile stacks wordmark over badge to preserve room beside the
              right-hand slot. */}
          <span className="flex flex-col items-start gap-1 md:flex-row md:items-center md:gap-2.5">
            <span className="text-wordmark leading-none tracking-tight whitespace-nowrap text-foreground max-[359px]:text-[1.375rem]">
              {/* Both halves are real text so the baseline lines up exactly;
                  same size, only the weight differs. */}
              <span className="hidden font-bold md:inline">{brand} </span>
              <span className="font-light">{descriptor}</span>
            </span>
            {typeof badge === "string" ? (
              <span className="rounded-md border border-un-blue-text/30 bg-un-blue-surface px-1.5 py-0.5 text-micro leading-none font-semibold whitespace-nowrap text-un-blue-text md:px-2 md:py-1 md:text-xs">
                {badge}
              </span>
            ) : (
              badge
            )}
          </span>
        </a>

        <div
          className={cn(
            "ms-auto flex self-stretch items-center gap-3",
            compact && hasMobileMenu && "relative min-w-9",
            compact && hasMobileMenu && children && "pe-12 lg:pe-0",
          )}
        >
          {navItems.length > 0 && (
            <nav className="hidden self-stretch items-stretch gap-1 lg:flex">
              {navItems.map((item) => {
                const { href: itemHref, label, icon: Icon } = item;
                const active = activeHref === itemHref;
                if (item.pages?.length)
                  return (
                    <NavGroup
                      key={itemHref}
                      item={item}
                      active={active}
                      currentHref={currentHref}
                      open={openGroup === itemHref}
                      onOpenChange={(next) =>
                        setOpenGroup((value) =>
                          next ? itemHref : value === itemHref ? null : value,
                        )
                      }
                    />
                  );
                return (
                  <a
                    key={itemHref}
                    href={itemHref}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "-my-3 inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-un-blue focus-visible:ring-offset-2",
                      active
                        ? "border-un-blue font-semibold text-un-blue-text"
                        : "border-transparent text-foreground/80 hover:text-foreground",
                    )}
                  >
                    {Icon && <Icon className="size-4" />}
                    {label}
                  </a>
                );
              })}
            </nav>
          )}
          {hasMobileMenu && (
            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={mobileMenuLabel}
                  className={cn(
                    "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground/80 transition-colors hover:text-foreground focus-visible:ring-focus-ring focus-visible:ring-un-blue/50 focus-visible:outline-none lg:hidden",
                    // Offset the 44px target to align its 24px icon with the emblem.
                    compact
                      ? "absolute -end-[13px] top-1/2 -translate-y-1/2"
                      : "-me-[13px]",
                  )}
                >
                  <Menu aria-hidden className="size-6" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={4}
                  className="z-50 min-w-48 space-y-1 overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                >
                  {navItems.map(
                    ({ href: itemHref, label, icon: Icon, pages }) => {
                      const active = activeHref === itemHref;
                      if (pages?.length)
                        return (
                          <DropdownMenu.Group key={itemHref}>
                            <DropdownMenu.Label
                              className={cn(
                                "flex items-center gap-2 px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground",
                                active && "text-un-blue-text",
                              )}
                            >
                              {Icon && <Icon aria-hidden className="size-4" />}
                              {label}
                            </DropdownMenu.Label>
                            {pages
                              .flatMap((page) => [
                                { ...page, depth: 1 },
                                ...(page.pages ?? []).map((sub) => ({
                                  ...sub,
                                  depth: 2,
                                })),
                              ])
                              .map((page) => {
                                const current = currentHref === page.href;
                                return (
                                  <DropdownMenu.Item
                                    key={page.href}
                                    asChild
                                    className={cn(
                                      "relative flex cursor-default items-center border-s-2 border-transparent py-1.5 pe-2 text-sm text-foreground outline-none select-none focus:bg-un-blue-surface focus:text-un-blue-text",
                                      page.depth === 1
                                        ? "ps-4"
                                        : "ps-7 text-xs",
                                      current &&
                                        "border-un-blue font-semibold text-un-blue-text",
                                    )}
                                  >
                                    <a
                                      href={page.href}
                                      aria-current={
                                        current ? "page" : undefined
                                      }
                                    >
                                      {page.label}
                                    </a>
                                  </DropdownMenu.Item>
                                );
                              })}
                          </DropdownMenu.Group>
                        );
                      return (
                        <DropdownMenu.Item
                          key={itemHref}
                          asChild={!active}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "relative flex cursor-default items-center border-s-2 border-transparent px-2 py-1.5 text-sm text-foreground outline-none select-none focus:bg-un-blue-surface focus:text-un-blue-text",
                            active &&
                              "border-un-blue font-semibold text-un-blue-text focus:text-un-blue-text",
                          )}
                        >
                          {active ? (
                            <span className="flex items-center gap-2">
                              {Icon && <Icon aria-hidden className="size-4" />}
                              {label}
                            </span>
                          ) : (
                            <a
                              href={itemHref}
                              className="flex items-center gap-2"
                            >
                              {Icon && <Icon aria-hidden className="size-4" />}
                              {label}
                            </a>
                          )}
                        </DropdownMenu.Item>
                      );
                    },
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
          {children}
        </div>
      </div>
    </header>
  );
}

const canHover = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * A section of the main navigation with pages. The label is a disclosure
 * button: a click, Enter or Space opens a panel with the section's pages, and
 * the reader picks one. Hover also opens it on devices that can hover; a click
 * after a hover keeps it open. Escape, a click outside and focus leaving close
 * it. Ported from the results site's masthead.
 */
function NavGroup({
  item,
  active,
  currentHref,
  open,
  onOpenChange: setOpen,
}: {
  item: NavItem;
  active: boolean;
  currentHref?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // The panel starts at the button; at the end where it would not fit.
  const [alignEnd, setAlignEnd] = React.useState(false);
  React.useLayoutEffect(() => {
    if (!open || !root.current) return;
    const left = root.current.getBoundingClientRect().left;
    setAlignEnd(left + 320 > window.innerWidth - 16);
  }, [open]);
  const panelId = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const toggle = React.useRef<HTMLButtonElement>(null);
  const timer = React.useRef<number | undefined>(undefined);
  // True while the panel is open only because the pointer is over it.
  const byHover = React.useRef(false);
  const schedule = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      byHover.current = next;
      setOpen(next);
    }, delay);
  };
  const close = React.useCallback(() => {
    window.clearTimeout(timer.current);
    byHover.current = false;
    setOpen(false);
  }, [setOpen]);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);
  const Icon = item.icon;
  return (
    <div
      ref={root}
      className="relative -my-3 flex"
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse" || !canHover()) return;
        if (open) window.clearTimeout(timer.current);
        else schedule(true, 90);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse" || !canHover()) return;
        if (open && !byHover.current) return;
        schedule(false, 200);
      }}
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null))
          close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          close();
          toggle.current?.focus();
        }
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-current={active ? "true" : undefined}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-3 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-un-blue focus-visible:ring-offset-2",
          active
            ? "border-un-blue font-semibold text-un-blue-text"
            : "border-transparent text-foreground/80 hover:text-foreground",
          open && !active && "text-foreground",
        )}
        onClick={() => {
          window.clearTimeout(timer.current);
          if (open && byHover.current) {
            // Opened by hovering: the click keeps it open.
            byHover.current = false;
            return;
          }
          byHover.current = false;
          setOpen(!open);
        }}
      >
        {Icon && <Icon className="size-4" />}
        {item.label}
        <ChevronDown
          aria-hidden
          className={cn("size-3.5 transition-transform", open && "rotate-180")}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={cn(
          "absolute top-full z-50 w-80",
          alignEnd ? "end-0" : "start-0",
          "rounded-b-md border border-border bg-popover p-2 text-popover-foreground shadow-lg",
        )}
      >
        {item.description && (
          <p className="px-2 pt-1 pb-2 text-xs text-muted-foreground">
            {item.description}
          </p>
        )}
        <ul className="space-y-0.5">
          {item.pages?.map((page) => {
            const current = currentHref === page.href;
            return (
              <li key={page.href}>
                <a
                  href={page.href}
                  aria-current={current ? "page" : undefined}
                  onClick={close}
                  className={cn(
                    "block rounded-md px-2 py-1.5 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-un-blue focus-visible:outline-none",
                  )}
                >
                  <span
                    className={cn(
                      "block text-sm text-foreground",
                      current && "font-medium text-un-blue-text",
                    )}
                  >
                    {page.label}
                  </span>
                  {page.description && (
                    <span className="block text-xs text-muted-foreground">
                      {page.description}
                    </span>
                  )}
                </a>
                {page.pages && page.pages.length > 0 && (
                  <ul className="ms-4 mb-1 border-s border-border ps-2">
                    {page.pages.map((sub) => {
                      const subCurrent = currentHref === sub.href;
                      return (
                        <li key={sub.href}>
                          <a
                            href={sub.href}
                            aria-current={subCurrent ? "page" : undefined}
                            onClick={close}
                            className={cn(
                              "block rounded-md px-2 py-1 text-xs text-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-un-blue focus-visible:outline-none",
                              subCurrent && "font-medium text-un-blue-text",
                            )}
                          >
                            {sub.label}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

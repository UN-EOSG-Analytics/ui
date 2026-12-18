import * as React from "react";
import {
  ArrowUpRight,
  ChartColumn,
  Landmark,
  Network,
  Target,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../lib/utils";
import { typography } from "../lib/typography";
import { ExternalLink } from "./external-link";
import {
  getSiteFamilyLabels,
  type SiteFamilyKey,
  type SiteFamilyLabels,
} from "../lib/site-family-labels";
export type {
  SiteFamilyKey,
  SiteFamilyLabels,
  SiteFamilySiteLabels,
} from "../lib/site-family-labels";

/** Fixed order: who, why, how much, what. Same on every site. */
const ORDER: SiteFamilyKey[] = ["systemChart", "mandates", "openUn", "results"];

const HOSTS: Record<SiteFamilyKey, string> = {
  systemChart: "systemchart.un.org",
  mandates: "mandates.un.org",
  openUn: "open.un.org",
  results: "results.un.org",
};

const ICONS: Record<SiteFamilyKey, LucideIcon> = {
  systemChart: Network,
  mandates: Landmark,
  openUn: ChartColumn,
  results: Target,
};

export interface SiteFamilyProps {
  /** The site this band is on. Its card is marked and is not a link. */
  current: SiteFamilyKey;
  locale?: string;
  /** Override the copy, for example with translations. */
  labels?: SiteFamilyLabels;
  /** Override a site's address, for example for a staging deployment. */
  hrefs?: Partial<Record<SiteFamilyKey, string>>;
  className?: string;
  /** Width and side padding of the inner container. Match the site's footer. */
  containerClassName?: string;
}

/**
 * The band that links the four sites on UN mandates, resources and results:
 * UN System Chart, UN Mandate Registry, Open UN and UN Results. Put it directly
 * above SiteFooter on every page.
 *
 * The rows of the cards (title, role, description, host) line up across the
 * cards through CSS subgrid, so a title that wraps does not push one card's
 * text below its neighbours'.
 *
 * Kept apart from SiteFooter on purpose: the footer is a replica of the
 * official un.org footer and carries compliance obligations.
 */
export function SiteFamily({
  current,
  locale,
  labels,
  hrefs,
  className,
  containerClassName = "max-w-4xl px-4 sm:px-8 lg:max-w-6xl",
}: SiteFamilyProps) {
  const copy = labels ?? getSiteFamilyLabels(locale);
  const headingId = React.useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn("border-t border-border bg-muted/40", className)}
    >
      <div className={cn("mx-auto py-8", containerClassName)}>
        <h2 id={headingId} className={cn(typography.sectionTitle, "mb-4")}>
          {copy.title}
        </h2>
        <ul className="grid grid-cols-2 gap-x-3 lg:grid-cols-4">
          {ORDER.map((key) => {
            const site = copy.sites[key];
            const Icon = ICONS[key];
            const here = key === current;
            const card = cn(
              "row-span-4 grid min-w-0 grid-rows-subgrid gap-y-1 rounded-xl border p-3 sm:p-4",
              here
                ? "border-un-blue bg-un-blue-surface"
                : "border-border bg-background transition-colors hover:border-un-blue focus-visible:border-un-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue",
            );
            const body = (
              <>
                <span className="flex items-start justify-between gap-2">
                  <span className={typography.subTitle}>
                    <span className="sm:hidden">{site.shortName}</span>
                    <span className="hidden sm:inline">{site.name}</span>
                  </span>
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-5 shrink-0",
                      here ? "text-un-blue-text" : "text-muted-foreground",
                    )}
                  />
                </span>
                <span
                  className={cn(
                    typography.caption,
                    here && "text-un-blue-text",
                  )}
                >
                  {site.role}
                </span>
                <span
                  className={cn(
                    typography.body,
                    "hidden text-muted-foreground sm:block",
                  )}
                >
                  {site.description}
                </span>
                <span className="flex min-w-0 items-center justify-between gap-2 self-end pt-2">
                  {here ? (
                    <span
                      className={cn(
                        typography.label,
                        "rounded-full bg-un-blue/10 px-2 py-0.5 text-un-blue-text-aaa",
                      )}
                    >
                      {copy.youAreHere}
                    </span>
                  ) : (
                    <>
                      <span className={cn(typography.caption, "truncate")}>
                        {HOSTS[key]}
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground rtl:-scale-x-100"
                      />
                    </>
                  )}
                </span>
              </>
            );
            return (
              <li
                key={key}
                className="row-span-4 mb-3 grid min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-subgrid"
              >
                {here ? (
                  <div aria-current="page" className={card}>
                    {body}
                  </div>
                ) : (
                  <ExternalLink
                    href={hrefs?.[key] ?? `https://${HOSTS[key]}/`}
                    newTabLabel={copy.newTab}
                    className={card}
                  >
                    {body}
                  </ExternalLink>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

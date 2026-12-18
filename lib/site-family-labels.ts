/**
 * Copy for the SiteFamily band. Site names are product names and stay the same
 * in every locale; roles and descriptions are UI copy. Only English exists so
 * far, so the other locales fall back to it until translations are added.
 *
 * Names follow the owner decision of 4 Dec 2026 (results/src/components/look/
 * sites.ts): "UN Mandate Registry", "Open UN", "UN Results", plus
 * "UN System Chart".
 */
export type SiteFamilyKey = "systemChart" | "mandates" | "openUn" | "results";

export interface SiteFamilySiteLabels {
  /** Product name. */
  name: string;
  /** Short name for narrow screens. */
  shortName: string;
  /** One word for the question the site answers: who, why, how much, what. */
  role: string;
  /** One short line. Hidden on phones. */
  description: string;
}

export interface SiteFamilyLabels {
  title: string;
  youAreHere: string;
  newTab: string;
  sites: Record<SiteFamilyKey, SiteFamilySiteLabels>;
}

export const siteFamilyLabels: Readonly<Record<"en", SiteFamilyLabels>> = {
  en: {
    title: "Four sites for more transparency and accountability",
    youAreHere: "You are here",
    newTab: "opens in a new tab",
    sites: {
      systemChart: {
        name: "UN System Chart",
        shortName: "System Chart",
        role: "Who",
        description: "The organizations of the UN system.",
      },
      mandates: {
        name: "UN Mandate Registry",
        shortName: "Mandate Registry",
        role: "Why",
        description: "What Member States asked for.",
      },
      openUn: {
        name: "Open UN",
        shortName: "Open UN",
        role: "How much",
        description: "Contributions and expenditure.",
      },
      results: {
        name: "UN Results",
        shortName: "UN Results",
        role: "What",
        description: "What the UN delivered.",
      },
    },
  },
};

export function getSiteFamilyLabels(locale?: string): SiteFamilyLabels {
  // Only English so far; see the note at the top of the file.
  void locale;
  return siteFamilyLabels.en;
}

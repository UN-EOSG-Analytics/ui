import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import * as React from "react";
import {
  GroupedTreemap,
  type GroupedTreemapRow,
} from "../components/grouped-treemap";
import { BinaryToggle } from "../components/binary-toggle";
import { YearSlider } from "../components/year-slider";
import { ChartFooter } from "../components/chart-footer";

const currency = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const rows: GroupedTreemapRow[] = [
  {
    key: "government",
    label: "Government contributors",
    color: "var(--color-faded-jade)",
    subgroups: [
      {
        key: "member-states",
        label: "Member States",
        labelVisibility: "auto",
        leaves: [
          {
            key: "a",
            label: "Contributor A",
            value: 86,
            onActivate: () => {},
            accessibleDescription: "Activates the contributor detail view.",
          },
          {
            key: "b",
            label: "Contributor B",
            value: 54,
            onActivate: () => {},
            segments: [
              {
                key: "assessed",
                label: "Assessed",
                value: 34,
                color: "var(--color-open-funding-assessed)",
              },
              {
                key: "voluntary",
                label: "Voluntary",
                value: 20,
                color: "var(--color-open-funding-voluntary-earmarked)",
              },
            ],
          },
          {
            key: "c",
            label: "Contributor C",
            value: 28,
            color: "var(--color-un-blue-tint)",
            textColor: "var(--color-un-blue-shade)",
          },
        ],
      },
    ],
  },
  {
    key: "non-government",
    label: "Non-government contributors",
    color: "var(--color-smoky)",
    subgroups: [
      {
        key: "foundations",
        label: "Foundations and trusts",
        labelVisibility: "tooltip-only",
        leaves: [
          { key: "d", label: "Foundation D", value: 33, onActivate: () => {} },
          { key: "e", label: "Foundation E", value: 18 },
        ],
      },
      {
        key: "other",
        label: "Other partners",
        labelVisibility: "visible",
        leaves: [
          { key: "f", label: "Partner F", value: 14 },
          { key: "g", label: "Partner G", value: 7 },
        ],
      },
    ],
  },
];

const meta = {
  title: "open.un.org/Charts/Treemap",
  component: GroupedTreemap,
  args: { rows, totalLabel: "Total" },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "The shared geometry and interaction foundation for row-based treemaps, using the Secretariat Overview as its literal visual and geometric source. Products supply taxonomy, colours, values and navigation. Rows are labelled; intermediate subgroups can remain spatially meaningful without a visible label; leaves expose the complete breadcrumb through hover, focus and assistive text. When summaries are omitted, the shell derives one Total from the currently visible positive leaves.",
      },
    },
  },
} satisfies Meta<typeof GroupedTreemap>;

export default meta;
type Story = StoryObj<typeof meta>;

function InteractiveExample({
  multipleTotals = false,
}: {
  multipleTotals?: boolean;
}) {
  const [query, setQuery] = React.useState("");
  const [year, setYear] = React.useState(2025);
  const [grouping, setGrouping] = React.useState<"type" | "region">("type");
  const scaledRows = rows.map((row, rowIndex) => ({
    ...row,
    subgroups: row.subgroups?.map((group) => ({
      ...group,
      leaves: group.leaves.map((leaf, index) => {
        const factor = 1 + (year - 2025) * (0.04 + (index + rowIndex) * 0.01);
        return {
          ...leaf,
          value: leaf.value * factor,
          segments: leaf.segments?.map((segment) => ({
            ...segment,
            value: segment.value * factor,
          })),
        };
      }),
    })),
  }));
  const leaves = scaledRows.flatMap((row) =>
    (row.subgroups ?? []).flatMap((group) => group.leaves),
  );
  const displayRows: GroupedTreemapRow[] =
    grouping === "type"
      ? scaledRows
      : [
          {
            key: "region-a",
            label: "Example region A",
            color: "var(--color-faded-jade)",
            leaves: leaves.filter((_, index) => index % 2 === 0),
          },
          {
            key: "region-b",
            label: "Example region B",
            color: "var(--color-smoky)",
            leaves: leaves.filter((_, index) => index % 2 === 1),
          },
        ];
  const matches = (label: string) =>
    label.toLowerCase().includes(query.trim().toLowerCase());
  const visibleLeaves = leaves.filter((leaf) => matches(leaf.label));
  return (
    <GroupedTreemap
      rows={displayRows}
      plotClassName="h-[560px] sm:h-[680px] lg:h-[780px]"
      search={{
        value: query,
        onChange: setQuery,
        label: "Search contributors",
        placeholder: "Search contributors",
        predicate: (label) => matches(label),
      }}
      yearControl={
        <YearSlider
          years={[2021, 2022, 2023, 2024, 2025]}
          selectedYear={year}
          onChange={setYear}
        />
      }
      controls={
        <BinaryToggle
          variant="segmented"
          label="Group contributors"
          options={[
            { value: "type", label: "Type" },
            { value: "region", label: "Region" },
          ]}
          value={grouping}
          onValueChange={(value) => setGrouping(value as "type" | "region")}
        />
      }
      footer={
        <ChartFooter
          hint="Click on a contributor to explore details"
          sourceLabel="Source: illustrative data"
          sourceDetails="Dummy values for reviewing the shared chart components."
        />
      }
      summaries={
        multipleTotals
          ? [
              {
                key: "total",
                label: "Total",
                value: currency.format(
                  visibleLeaves.reduce((sum, leaf) => sum + leaf.value, 0) *
                    1_000_000,
                ),
              },
              {
                key: "contributors",
                label: "Contributors",
                value: String(visibleLeaves.length),
              },
            ]
          : undefined
      }
      totalLabel="Total"
      formatValue={(value) => currency.format(value * 1_000_000)}
      formatAccessibleValue={(value) => `${value} million US dollars`}
      showLeafValues
      emptyContent={
        <div className="grid h-full place-items-center text-sm text-muted-foreground">
          No contributors match this search.
        </div>
      }
    />
  );
}

export const OneTotal: Story = {
  args: { rows },
  render: () => <InteractiveExample />,
};

export const MultipleTotals: Story = {
  args: { rows },
  render: () => <InteractiveExample multipleTotals />,
};

const secretariatRows: GroupedTreemapRow[] = [
  {
    key: "peace-security",
    label: "Maintenance of international peace and security",
    color: "var(--color-faded-jade)",
    subgroups: [
      {
        key: "peacekeeping",
        label: "Peacekeeping operations",
        labelVisibility: "tooltip-only",
        leaves: [
          { key: "MINUSCA", label: "MINUSCA", value: 68, onActivate: () => {} },
          { key: "MONUSCO", label: "MONUSCO", value: 54, onActivate: () => {} },
          { key: "UNMISS", label: "UNMISS", value: 43, onActivate: () => {} },
        ],
      },
      {
        key: "special-political-missions",
        label: "Special political missions",
        labelVisibility: "tooltip-only",
        leaves: [
          { key: "UNAMA", label: "UNAMA", value: 31, onActivate: () => {} },
          { key: "UNSOM", label: "UNSOM", value: 18, onActivate: () => {} },
        ],
      },
      {
        key: "other",
        label: "Other peace and security entities",
        labelVisibility: "tooltip-only",
        leaves: [
          { key: "DPO", label: "DPO", value: 38, onActivate: () => {} },
          { key: "DPPA", label: "DPPA", value: 27, onActivate: () => {} },
        ],
      },
    ],
  },
  {
    key: "development",
    label: "International cooperation for development",
    color: "var(--color-camouflage-green)",
    leaves: [
      { key: "DESA", label: "DESA", value: 39, onActivate: () => {} },
      { key: "UNCTAD", label: "UNCTAD", value: 24, onActivate: () => {} },
      {
        key: "STA",
        label: "Staff Assessment",
        value: 11,
        onActivate: () => {},
      },
    ],
  },
];

/** Literal Secretariat Overview grammar, including hidden subgroup outlines and automatic Total. */
export const CanonicalSecretariatOverview: Story = {
  args: { rows: secretariatRows },
  render: () => (
    <GroupedTreemap
      rows={secretariatRows}
      totalLabel="Total"
      formatValue={(value) => currency.format(value * 1_000_000)}
    />
  ),
};

/** A small info button after each row heading; its clicks do not zoom the row. */
export const RowLabelAddon: Story = {
  args: { rows: secretariatRows },
  render: () => (
    <GroupedTreemap
      rows={secretariatRows.map((row) => ({
        ...row,
        labelAddon: (
          <button
            type="button"
            aria-label={`About ${row.label}`}
            title={`About ${row.label}`}
            className="flex size-5 items-center justify-center rounded-full text-xs text-shuttle-gray hover:bg-muted"
            onClick={() => window.alert(row.label)}
          >
            i
          </button>
        ),
      }))}
      rowLabelSpace={24}
      totalLabel="Total"
      formatValue={(value) => currency.format(value * 1_000_000)}
    />
  ),
};

/** Input order keeps semantic sequences stable even when a later row is larger. */
export const SemanticRowOrder: Story = {
  args: { rows },
  render: () => (
    <GroupedTreemap
      rows={[rows[1], rows[0]]}
      height={480}
      layout={{ rowOrder: "input" }}
      summaries={[
        { key: "total", label: "Total", value: currency.format(240_000_000) },
      ]}
      totalLabel="Total"
      formatValue={(value) => currency.format(value * 1_000_000)}
    />
  ),
};

/** Many small rows: each one is a group, so the small ones merge into "Other (n)". */
const manyRows: GroupedTreemapRow[] = Array.from({ length: 60 }, (_, index) => {
  const value = Math.round(400 / (index + 1) ** 1.6) + 1;
  return {
    key: `entity-${index + 1}`,
    label: `Entity ${index + 1}`,
    color: "var(--color-un-blue)",
    leaves: [
      { key: `fund-${index + 1}`, label: `Fund ${index + 1}`, value, onActivate: () => {} },
    ],
  };
});

/**
 * `otherRows="list"`: a click on "Other (n)" opens the List view with only
 * those rows, instead of a zoom that merges small rows again.
 */
export const OtherRowsOpenTheList: Story = {
  args: { rows: manyRows },
  render: () => (
    <GroupedTreemap
      rows={manyRows}
      height={420}
      layout={{ rowOrder: "value-desc", rowGap: 3 }}
      rowLabelSpace={24}
      showRowLabels
      otherRows="list"
      totalLabel="Total"
      formatValue={(value) => currency.format(value * 1_000_000)}
    />
  ),
};

// Partly paid tiles fill from the bottom. Hover a small tile: its enlarged
// copy stacks the segments the same way.
const paymentRows: GroupedTreemapRow[] = [
  {
    key: "payments",
    label: "Assessments",
    leaves: (
      [
        ["a", "Contributor A", 120, 120],
        ["b", "Contributor B", 80, 50],
        ["c", "Contributor C", 30, 12],
        ["d", "Contributor D", 4, 1],
        ["e", "Contributor E", 3, 3],
      ] as const
    ).map(([key, label, assessed, paid]) => ({
      key,
      label,
      value: assessed,
      color: "#fff",
      borderColor: "var(--color-open-funding-assessed)",
      borderWidth: 2,
      textColor: "var(--color-gray-900)",
      onActivate: () => {},
      segments: [
        {
          key: "paid",
          label: "Paid",
          value: paid,
          color: "var(--color-open-funding-assessed)",
        },
      ],
    })),
  },
];

export const SegmentsFromBottom: Story = {
  args: { rows: paymentRows },
  render: () => (
    <GroupedTreemap
      rows={paymentRows}
      height={320}
      segmentOrigin="bottom"
      showRowLabels={false}
      totalLabel="Assessed"
      formatValue={(value) => currency.format(value * 1_000_000)}
    />
  ),
};

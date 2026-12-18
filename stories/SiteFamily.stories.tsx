import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SiteFamily } from "../components/site-family";
import { SiteFooter } from "../components/site-footer";

const meta = {
  title: "Page Structure/SiteFamily",
  component: SiteFamily,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Links the four sites on UN mandates, resources and results. Put it directly above SiteFooter. The current site is marked and is not a link. Card rows line up through CSS subgrid.",
      },
    },
  },
} satisfies Meta<typeof SiteFamily>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OnOpenUn: Story = { args: { current: "openUn" } };
export const OnMandates: Story = { args: { current: "mandates" } };
export const OnResults: Story = { args: { current: "results" } };
export const OnSystemChart: Story = { args: { current: "systemChart" } };
export const AboveFooter: Story = {
  args: { current: "openUn" },
  render: (args) => (
    <>
      <SiteFamily {...args} />
      <SiteFooter locale="en" />
    </>
  ),
};
export const RightToLeft: Story = {
  args: { current: "results" },
  render: (args) => (
    <div dir="rtl">
      <SiteFamily {...args} />
    </div>
  ),
};

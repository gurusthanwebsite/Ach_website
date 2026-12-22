import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Programs & Retreats | Gurusthan Arunachalam",
  description: "Daily pyramid meditation sittings, Mouna Dhyanam retreats, and full moon gatherings.",
};

export default function ProgramsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Events & Gatherings | Gurusthan Arunachalam",
  description: "Upcoming spiritual events, meditation sessions, and community gatherings at Gurusthan Arunachalam.",
};

export default function EventsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

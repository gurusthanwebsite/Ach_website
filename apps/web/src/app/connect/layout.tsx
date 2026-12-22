import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gurusthan Connect | Gurusthan Arunachalam",
  description: "Devotee fellowship portal for Gurusthan Arunachalam.",
};

export default function ConnectLayout({ children }: { children: React.ReactNode }) {
  return children;
}

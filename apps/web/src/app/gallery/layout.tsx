import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sanctuary Gallery | Gurusthan Arunachalam",
  description: "Photos of meditation gatherings, the pyramid, Guruprasadam, and Mount Arunachala.",
};

export default function GalleryLayout({ children }: { children: React.ReactNode }) {
  return children;
}

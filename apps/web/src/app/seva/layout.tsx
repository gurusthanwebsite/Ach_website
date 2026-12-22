import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Seva & Guruprasadam | Gurusthan Arunachalam",
  description: "Volunteer and serve through Guruprasadam Annadanam and sanctuary seva.",
};

export default function SevaLayout({ children }: { children: React.ReactNode }) {
  return children;
}

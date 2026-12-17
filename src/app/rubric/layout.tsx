import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rubric Editor",
};

export default function RubricLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

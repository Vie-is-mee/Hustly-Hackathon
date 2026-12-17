import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Judge Workbench",
};

export default function JudgeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

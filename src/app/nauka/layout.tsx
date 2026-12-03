import type { Metadata } from "next";
import "./learning.css";
export const metadata: Metadata = {
  title: "Nauka",
  robots: { index: false, follow: false },
};
export default function LearningLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

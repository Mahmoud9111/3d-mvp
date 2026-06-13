import type { Metadata } from "next";
import Hero from "./Hero";

export const metadata: Metadata = {
  title: "Element Tester — Model Viewer",
  description: "Hero-style test page for AI-generated R3F elements.",
};

export default function ModelViewerPage() {
  return <Hero />;
}

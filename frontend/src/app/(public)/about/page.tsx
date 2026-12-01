import type { Metadata } from "next";
import { AboutStory } from "@/components/home/about-story";

export const metadata: Metadata = { title: "About Us" };

export default function AboutPage() {
  return (
    <main className="route-enter min-h-screen">
      <AboutStory page />
    </main>
  );
}

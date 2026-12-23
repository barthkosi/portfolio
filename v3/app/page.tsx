import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { HeroPrototype } from "@/components/interface/HeroPrototype";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F5F5",
};

export default function Home() {
  preload("/pt-init.js?v=5", { as: "script", fetchPriority: "high" });

  return (
    <>
      <HeroPrototype />
      <script src="/pt-init.js?v=5" async fetchPriority="high" />
    </>
  );
}

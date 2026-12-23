import type { Metadata, Viewport } from "next";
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
  return <HeroPrototype />;
}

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
  preload("/pt-init.js?v=7", { as: "script", fetchPriority: "high" });

  return (
    <>
      <style>{`html,body,#app-scroll,#page-transition-cover{background-color:#F5F5F5!important;color-scheme:light}#page-transition-canvas{background-color:transparent!important}`}</style>
      <HeroPrototype />
      <script src="/pt-init.js?v=7" async fetchPriority="high" />
    </>
  );
}

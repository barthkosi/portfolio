import type { Metadata, Viewport } from "next";
import { WorkPrototype } from "@/components/interface/WorkPrototype";
import { getWorkProjects } from "@/lib/work-projects";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Projects & Work.",
  alternates: {
    canonical: "/work",
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F5F5",
};

export default async function WorkPage() {
  const projects = await getWorkProjects();
  return <WorkPrototype projects={projects} />;
}

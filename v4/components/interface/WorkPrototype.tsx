import { TransitionLink } from "@/components/interface/PageTransition";
import { WorkGallery } from "@/components/interface/WorkGallery";
import type { WorkProject } from "@/lib/work-projects";

export function WorkPrototype({ projects }: { projects: WorkProject[] }) {
  return (
    <div className="work-prototype">
      <header className="work-prototype__header">
        <TransitionLink
          href="/"
          className="work-prototype__back"
          aria-label="Back to home"
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
          >
            <path
              d="M12.5 4.5 7 10l5.5 5.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </TransitionLink>
        <h1 className="work-prototype__heading">Projects & Work.</h1>
      </header>

      <WorkGallery projects={projects} />
    </div>
  );
}

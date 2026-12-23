import { TransitionLink } from "@/components/interface/PageTransition";
import { WorkIndexRail } from "@/components/interface/WorkIndexRail";
import { WorkShotStrip } from "@/components/interface/WorkShotStrip";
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

      <div className="work-prototype__layout">
        <div className="work-prototype__list">
          {projects.map((project, index) => (
            <section
              key={project.id}
              id={`work-${project.slug}`}
              className="work-project"
            >
              <div className="work-project__copy">
                <h2>{project.title}</h2>
                {project.description ? <p>{project.description}</p> : null}
              </div>
              <WorkShotStrip
                shots={project.shots}
                href={project.href}
                external={project.external}
                priority={index === 0}
              />
            </section>
          ))}
        </div>

        <WorkIndexRail
          items={projects.map((project) => ({
            slug: project.slug,
            title: project.title,
            count: project.shots.length,
          }))}
        />
      </div>
    </div>
  );
}

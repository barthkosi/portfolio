"use client";

import { useEffect, useState } from "react";

type WorkIndexRailProps = {
  items: { slug: string; title: string; count: number }[];
};

export function WorkIndexRail({ items }: WorkIndexRailProps) {
  const [active, setActive] = useState(items[0]?.slug ?? "");

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(`work-${item.slug}`))
      .filter((node): node is HTMLElement => Boolean(node));
    if (sections.length === 0) return;
    const root = document.getElementById("app-scroll");

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const slug = visible?.target.id.replace(/^work-/, "");
        if (slug) setActive(slug);
      },
      {
        root,
        rootMargin: "-20% 0px -55% 0px",
        threshold: [0.15, 0.4, 0.7],
      },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav className="work-index" aria-label="Project index">
      <ol>
        {items.map((item) => (
          <li key={item.slug}>
            <a
              href={`#work-${item.slug}`}
              aria-current={active === item.slug ? "location" : undefined}
              onClick={(event) => {
                const section = document.getElementById(`work-${item.slug}`);
                const scroller = document.getElementById("app-scroll");
                if (!section || !scroller) return;
                event.preventDefault();
                const top =
                  section.getBoundingClientRect().top -
                  scroller.getBoundingClientRect().top +
                  scroller.scrollTop;
                scroller.scrollTo({ top, behavior: "smooth" });
              }}
            >
              <span>{item.title}</span>
              <span className="work-index__count">{item.count}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

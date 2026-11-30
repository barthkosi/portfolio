"use client";

import { useEffect } from "react";

const THEME_FAVICON_ATTR = "data-theme-favicon";
const PNG_SIZES = [16, 32, 48, 192] as const;

function applyThemeFavicon(isDark: boolean) {
  const head = document.head;
  if (!head) {
    return;
  }

  const theme = isDark ? "dark" : "light";
  const icoHref = isDark ? "/favicon-dark.ico" : "/favicon.ico";

  // Disable SSR media-scoped icon links without removing React-managed DOM nodes.
  const existingLinks = head.querySelectorAll<HTMLLinkElement>(
    `link[rel~="icon"]:not([${THEME_FAVICON_ATTR}])`,
  );
  existingLinks.forEach((link) => {
    link.media = "not all";
  });

  // Remove previously injected dynamic favicon links so browsers repaint on switch.
  head
    .querySelectorAll<HTMLLinkElement>(`link[${THEME_FAVICON_ATTR}]`)
    .forEach((link) => link.remove());

  const fragment = document.createDocumentFragment();

  for (const size of PNG_SIZES) {
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/png";
    link.sizes = `${size}x${size}`;
    link.href = `/favicon-${theme}-${size}x${size}.png`;
    link.setAttribute(THEME_FAVICON_ATTR, theme);
    fragment.appendChild(link);
  }

  const icoLink = document.createElement("link");
  icoLink.rel = "icon";
  icoLink.type = "image/x-icon";
  icoLink.href = icoHref;
  icoLink.setAttribute(THEME_FAVICON_ATTR, theme);
  fragment.appendChild(icoLink);

  head.appendChild(fragment);
}

/**
 * Keeps browser tab favicons synced with live OS/browser light & dark mode switches
 * across browsers that do not dynamically re-evaluate <link media="..."> on icons.
 */
export function ThemeFavicon() {
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    applyThemeFavicon(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      applyThemeFavicon(event.matches);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return null;
}

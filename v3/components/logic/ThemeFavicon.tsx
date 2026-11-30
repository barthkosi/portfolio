"use client";

import { useEffect } from "react";

const THEME_FAVICON_ATTR = "data-theme-favicon";
const PNG_SIZES = [16, 32, 48, 192] as const;

function resolveIconHref(link: HTMLLinkElement, theme: "light" | "dark", icoHref: string) {
  const type = link.getAttribute("type");
  const hrefAttr = link.getAttribute("href") ?? "";
  if (type === "image/x-icon" || hrefAttr.endsWith(".ico")) {
    return icoHref;
  }

  const sizes = link.getAttribute("sizes");
  if (sizes && PNG_SIZES.some((size) => `${size}x${size}` === sizes)) {
    return `/favicon-${theme}-${sizes}.png`;
  }

  return `/favicon-${theme}-32x32.png`;
}

function applyThemeFavicon(isDark: boolean) {
  const head = document.head;
  if (!head) {
    return;
  }

  const theme = isDark ? "dark" : "light";
  const icoHref = isDark ? "/favicon-dark.ico" : "/favicon.ico";
  const appleHref = isDark ? "/apple-touch-icon-dark.png" : "/apple-touch-icon.png";

  // Rewrite SSR icon links in place (without removing React-managed DOM nodes) so
  // browsers like iOS Safari that ignore `media` attributes on icon links never see
  // a conflicting theme URL.
  const existingIconLinks = head.querySelectorAll<HTMLLinkElement>(
    `link[rel~="icon"]:not([${THEME_FAVICON_ATTR}])`,
  );
  existingIconLinks.forEach((link) => {
    link.href = resolveIconHref(link, theme, icoHref);
    link.media = "not all";
  });

  // iOS Safari also uses apple-touch-icon for tabs, bookmarks, and favorites.
  const existingAppleLinks = head.querySelectorAll<HTMLLinkElement>(
    `link[rel="apple-touch-icon"]:not([${THEME_FAVICON_ATTR}])`,
  );
  existingAppleLinks.forEach((link) => {
    link.href = appleHref;
  });

  // Remove previously injected dynamic links and re-append fresh ones so browsers
  // immediately repaint the tab favicon on live theme switches.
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

  const appleLink = document.createElement("link");
  appleLink.rel = "apple-touch-icon";
  appleLink.type = "image/png";
  appleLink.sizes = "180x180";
  appleLink.href = appleHref;
  appleLink.setAttribute(THEME_FAVICON_ATTR, theme);
  fragment.appendChild(appleLink);

  head.appendChild(fragment);
}

/**
 * Keeps browser tab favicons and Apple touch icons synced with live OS/browser
 * light & dark mode switches across iOS Safari, Android, and desktop browsers.
 */
export function ThemeFavicon() {
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    let appliedDark = mediaQuery.matches;
    applyThemeFavicon(appliedDark);

    const syncTheme = (isDark: boolean) => {
      if (isDark === appliedDark) {
        return;
      }
      appliedDark = isDark;
      applyThemeFavicon(isDark);
    };

    const handleChange = (event: MediaQueryListEvent) => {
      syncTheme(event.matches);
    };

    // On iOS, toggling Appearance via Control Center or Settings can happen while
    // Safari is briefly inactive; re-check when returning to the foreground.
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncTheme(mediaQuery.matches);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        mediaQuery.removeEventListener("change", handleChange);
      };
    }

    mediaQuery.addListener(handleChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      mediaQuery.removeListener(handleChange);
    };
  }, []);

  return null;
}

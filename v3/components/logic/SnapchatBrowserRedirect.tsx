"use client";

import { useCallback, useEffect, useState } from "react";
import {
  buildExternalBrowserUrl,
  getMobilePlatform,
  isSnapchatInAppBrowser,
  type MobilePlatform,
  SNAPCHAT_REDIRECT_STORAGE_KEY,
} from "@/lib/snapchat-browser";

const FALLBACK_DELAY_MS = 800;
const COPIED_RESET_MS = 2000;

type SnapchatWindow = Window & {
  __snapchatRedirectAttemptedHref?: string;
};

type FallbackState = {
  currentUrl: string;
  externalUrl: string | null;
  platform: MobilePlatform | null;
};

async function copyUrlToClipboard(url: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      // Fall through to execCommand fallback for restricted WebViews.
    }
  }

  try {
    const input = document.createElement("textarea");
    input.value = url;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Attempts to break out of Snapchat's in-app browser into the phone's default
 * browser. If Snapchat blocks automatic redirection without a user gesture,
 * reveals a compact fallback prompt with a direct link and copy action.
 */
export function SnapchatBrowserRedirect() {
  const [fallback, setFallback] = useState<FallbackState | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    if (!isSnapchatInAppBrowser(ua)) {
      return;
    }

    const currentUrl = window.location.href;
    const maxTouchPoints = navigator.maxTouchPoints || 0;
    const platform = getMobilePlatform(ua, maxTouchPoints);
    const externalUrl = buildExternalBrowserUrl(currentUrl, ua, maxTouchPoints);
    const win = window as SnapchatWindow;

    let alreadyAttempted = win.__snapchatRedirectAttemptedHref === currentUrl;
    if (!alreadyAttempted) {
      try {
        alreadyAttempted =
          window.sessionStorage.getItem(SNAPCHAT_REDIRECT_STORAGE_KEY) === currentUrl;
      } catch {
        // Ignore storage errors inside restricted WebViews.
      }
    }

    if (externalUrl && !alreadyAttempted) {
      win.__snapchatRedirectAttemptedHref = currentUrl;
      try {
        window.sessionStorage.setItem(SNAPCHAT_REDIRECT_STORAGE_KEY, currentUrl);
      } catch {
        // Ignore storage errors inside restricted WebViews.
      }
      window.location.href = externalUrl;
    }

    let timerId: number | null = window.setTimeout(() => {
      timerId = null;
      if (document.visibilityState === "visible") {
        setFallback({ currentUrl, externalUrl, platform });
      }
    }, FALLBACK_DELAY_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden" && timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setCopied(false);
    }, COPIED_RESET_MS);

    return () => window.clearTimeout(timerId);
  }, [copied]);

  const handleCopy = useCallback(async () => {
    if (!fallback) {
      return;
    }

    const ok = await copyUrlToClipboard(fallback.currentUrl);
    if (ok) {
      setCopied(true);
    }
  }, [fallback]);

  const handleDismiss = useCallback(() => {
    setFallback(null);
  }, []);

  if (!fallback) {
    return null;
  }

  const openLabel = fallback.platform === "ios" ? "Open in Safari" : "Open in browser";

  return (
    <aside
      role="dialog"
      aria-label="Open in default browser"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] mx-auto flex max-w-[360px] flex-col gap-3 rounded-[20px] border border-border-strong bg-background-secondary/95 p-4 backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="label-md text-content-primary">Open in your browser</p>
          <p className="body-xs text-content-tertiary">
            Snapchat&apos;s built-in browser breaks parts of this site. Tap below or use{" "}
            <span className="text-content-secondary">••• → Open in Browser</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-content-tertiary transition-colors hover:bg-background-tertiary hover:text-content-primary"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="size-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>

      <div className="flex items-center gap-2">
        {fallback.externalUrl ? (
          <a
            href={fallback.externalUrl}
            className="label-sm flex flex-1 items-center justify-center rounded-full bg-background-inverse px-4 py-2.5 text-center text-content-inverse transition-opacity active:opacity-80"
          >
            {openLabel}
          </a>
        ) : null}
        <button
          type="button"
          onClick={handleCopy}
          className="label-sm flex cursor-pointer items-center justify-center rounded-full border border-border-default bg-background-tertiary px-4 py-2.5 text-content-secondary transition-colors hover:border-border-strong hover:text-content-primary"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </aside>
  );
}

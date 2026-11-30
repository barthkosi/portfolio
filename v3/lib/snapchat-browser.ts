export type MobilePlatform = "ios" | "android";

export const SNAPCHAT_REDIRECT_STORAGE_KEY = "v3:snapchat-external-redirect";

const SNAPCHAT_BOT_RE = /Snap URL Preview|\bbot\b|crawler|spider/i;
const SNAPCHAT_UA_RE = /\bSnapchat(?:\/|\d|\s|$)/i;
const ANDROID_UA_RE = /Android/i;
const IOS_UA_RE = /iPhone|iPad|iPod/i;
const MAC_UA_RE = /Macintosh/i;
const IOS_VERSION_RE = /(?:iPhone\s+OS|CPU\s+OS|OS)\s+(\d+)_/i;

/**
 * Returns true for Snapchat's mobile in-app browser while excluding
 * Snapchat's server-side link preview crawler (Snap URL Preview Service).
 */
export function isSnapchatInAppBrowser(userAgent: string): boolean {
  if (!userAgent) {
    return false;
  }

  return !SNAPCHAT_BOT_RE.test(userAgent) && SNAPCHAT_UA_RE.test(userAgent);
}

export function getMobilePlatform(
  userAgent: string,
  maxTouchPoints = 0,
): MobilePlatform | null {
  if (!userAgent) {
    return null;
  }

  if (ANDROID_UA_RE.test(userAgent)) {
    return "android";
  }

  if (IOS_UA_RE.test(userAgent) || (MAC_UA_RE.test(userAgent) && maxTouchPoints > 1)) {
    return "ios";
  }

  return null;
}

export function getIosMajorVersion(userAgent: string): number | null {
  const match = userAgent.match(IOS_VERSION_RE);
  if (!match?.[1]) {
    return null;
  }

  const major = Number.parseInt(match[1], 10);
  return Number.isNaN(major) ? null : major;
}

/**
 * Builds a platform-specific URL that hands off from Snapchat's in-app WebView
 * to the phone's external browser:
 * - Android: packageless intent:// URI so the OS opens the user's default browser.
 * - iOS: x-safari-https:// (or com-apple-mobilesafari-tab: on iOS 16 / <=14).
 */
export function buildExternalBrowserUrl(
  currentHref: string,
  userAgent: string,
  maxTouchPoints = 0,
): string | null {
  let parsed: URL;
  try {
    parsed = new URL(currentHref);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const platform = getMobilePlatform(userAgent, maxTouchPoints);
  if (platform === "android") {
    const scheme = parsed.protocol.slice(0, -1);
    const withoutScheme = parsed.href.replace(/^https?:\/\//i, "");
    return `intent://${withoutScheme}#Intent;scheme=${scheme};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(parsed.href)};end`;
  }

  if (platform === "ios") {
    const iosMajor = getIosMajorVersion(userAgent);
    if (iosMajor !== null && (iosMajor === 16 || iosMajor < 15)) {
      return `com-apple-mobilesafari-tab:${parsed.href}`;
    }
    return `x-safari-${parsed.href}`;
  }

  return null;
}

/**
 * Synchronous pre-hydration script that attempts to hand off Snapchat's in-app
 * browser to the phone's default browser before React or WebGL initializes.
 */
export const SNAPCHAT_REDIRECT_BOOTSTRAP_SCRIPT = `(function(){try{var ua=navigator.userAgent||"";if(/Snap URL Preview|\\bbot\\b|crawler|spider/i.test(ua)||!/\\bSnapchat(?:\\/|\\d|\\s|$)/i.test(ua))return;var href=window.location.href;if(!/^https?:\\/\\//i.test(href))return;var key="${SNAPCHAT_REDIRECT_STORAGE_KEY}";try{if(window.sessionStorage.getItem(key)===href)return;window.sessionStorage.setItem(key,href);}catch(_){}var target=null;if(/Android/i.test(ua)){var scheme=/^https:/i.test(href)?"https":"http";var withoutScheme=href.replace(/^https?:\\/\\//i,"");target="intent://"+withoutScheme+"#Intent;scheme="+scheme+";action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url="+encodeURIComponent(href)+";end";}else if(/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&(navigator.maxTouchPoints||0)>1)){var m=ua.match(/(?:iPhone\\s+OS|CPU\\s+OS|OS)\\s+(\\d+)_/i);var iosMajor=m?parseInt(m[1],10):null;target=iosMajor!==null&&(iosMajor===16||iosMajor<15)?"com-apple-mobilesafari-tab:"+href:"x-safari-"+href;}if(target){window.__snapchatRedirectAttemptedHref=href;window.location.href=target;}}catch(_){}})();`;

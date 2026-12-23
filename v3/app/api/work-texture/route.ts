import { type NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MEDIA_HOST = "cdn.barthkosi.com";

function allowedMediaUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.hostname !== MEDIA_HOST) return null;
    if (url.username || url.password || url.port) return null;
    const transformed = url.pathname.match(/^\/cdn-cgi\/image\/[^/]+\/(.+)$/);
    if (transformed) {
      url.pathname = `/${transformed[1]}`;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const src = allowedMediaUrl(request.nextUrl.searchParams.get("src"));
  if (!src) {
    return NextResponse.json({ error: "Invalid media URL" }, { status: 400 });
  }

  const headers = new Headers();
  const range = request.headers.get("range");
  if (range) headers.set("range", range);

  const upstream = await fetch(src, { headers, redirect: "follow" });
  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.json(
      { error: "Media request failed" },
      { status: upstream.status },
    );
  }

  const responseHeaders = new Headers();
  for (const key of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "etag",
    "last-modified",
  ]) {
    const value = upstream.headers.get(key);
    if (value) responseHeaders.set(key, value);
  }
  responseHeaders.set("cache-control", "public, max-age=86400");

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

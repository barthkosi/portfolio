import { getContentIndex, getPostBySlug } from "@/lib/content-store";
import type { PostDocument, PostMeta } from "@/lib/content-types";
import { MEDIA_CDN_BASE } from "@/lib/media";

export type WorkShot = {
  src: string;
  alt: string;
  kind?: "image" | "video";
  poster?: string;
  width?: number;
  height?: number;
};

export type WorkProject = {
  id: string;
  slug: string;
  title: string;
  description: string;
  href?: string;
  external?: boolean;
  shots: WorkShot[];
};

function mediaUrl(path: string): string {
  return `${MEDIA_CDN_BASE}/${path}`;
}

function imageShot(path: string, alt: string): WorkShot {
  return { kind: "image", src: mediaUrl(path), alt };
}

function videoShot(path: string, alt: string, poster: string): WorkShot {
  return {
    kind: "video",
    src: mediaUrl(path),
    alt,
    poster: mediaUrl(poster),
  };
}

const CURATED_SHOTS: Record<string, WorkShot[]> = {
  llygant: [
    imageShot("work/llygant/llygant-cover.png", "LLYGANT cover"),
    videoShot(
      "work/llygant/llygant-glass-mark.mp4",
      "LLYGANT glass mark",
      "work/llygant/llygant-cover.png",
    ),
    imageShot("work/llygant/llygant-3d-logo.png", "LLYGANT 3D logo"),
  ],
  "meji-meji": [
    imageShot("work/meji-meji/cover.png", "Meji Meji cover"),
    videoShot(
      "work/meji-meji/meji-meji-browser-cloth.mp4",
      "Meji Meji browser cloth",
      "work/meji-meji/cover.png",
    ),
    imageShot("work/meji-meji/moodboard-collage.png", "Meji Meji moodboard"),
    imageShot("work/meji-meji/hats.png", "Meji Meji hats"),
    imageShot("work/meji-meji/milo-hat.png", "Meji Meji Milo hat"),
    imageShot("work/meji-meji/tom-tom-hat.png", "Meji Meji Tom Tom hat"),
    imageShot("work/meji-meji/meji-meji-sticker.png", "Meji Meji sticker"),
  ],
  spectrapay: [
    imageShot("work/spectrapay/cover.png", "SpectraPay cover"),
    imageShot("work/spectrapay/spectrapay.png", "SpectraPay"),
  ],
  x402: [
    imageShot("work/x402/x402-cover.png", "x402 cover"),
    imageShot("work/x402/x402-banner.png", "x402 banner"),
    imageShot("work/x402/x402-01.png", "x402 screen 1"),
    imageShot("work/x402/x402-02.png", "x402 screen 2"),
    imageShot("work/x402/x402-03.png", "x402 screen 3"),
    imageShot("work/x402/x402-04.png", "x402 screen 4"),
    imageShot("work/x402/x402-05.png", "x402 screen 5"),
    imageShot("work/x402/x402-06.png", "x402 screen 6"),
    imageShot("work/x402/x402-07.png", "x402 screen 7"),
    imageShot("work/x402/x402-filtered.png", "x402 filtered view"),
  ],
  explrar: [
    imageShot("work/explrar/explrar-cover.png", "Explrar cover"),
    imageShot("work/explrar/explrar-banner.png", "Explrar banner"),
    imageShot("work/explrar/explrar-map.png", "Explrar map"),
    imageShot("work/explrar/explrar-trip-plan.png", "Explrar trip plan"),
    imageShot("work/explrar/explrar-activities.png", "Explrar activities"),
    imageShot("work/explrar/explrar-badges.png", "Explrar badges"),
    imageShot("work/explrar/explrar-homescreen.png", "Explrar home screen"),
    imageShot("work/explrar/explrar-homescreen-2.png", "Explrar home screen detail"),
    imageShot("work/explrar/explrar-date-picker.png", "Explrar date picker"),
    imageShot("work/explrar/explrar-itinerary-form.png", "Explrar itinerary form"),
    imageShot("work/explrar/explrar-widget-tutorial.png", "Explrar widget tutorial"),
    imageShot("work/explrar/old-explrar.png", "Earlier Explrar screens"),
  ],
  bookworm: [
    imageShot("work/bookworm/bw-cover.png", "Bookworm cover"),
    imageShot("work/bookworm/bw-showcase-1.png", "Bookworm showcase"),
    imageShot("work/bookworm/bookworm-01.png", "Bookworm screen 1"),
    imageShot("work/bookworm/bookworm-02.png", "Bookworm screen 2"),
    imageShot("work/bookworm/bookworm-03.png", "Bookworm screen 3"),
    imageShot("work/bookworm/bw-collections-01.png", "Bookworm collections"),
    imageShot("work/bookworm/bw-collections-02.png", "Bookworm collections detail"),
  ],
  atoms: [
    imageShot("work/atoms/atoms-cover.png", "Atoms cover"),
    imageShot("work/atoms/atoms-demo.gif", "Atoms demo"),
    imageShot("work/atoms/atoms-landing-hero.png", "Atoms landing hero"),
    imageShot("work/atoms/atoms-desktop.png", "Atoms desktop"),
    imageShot("work/atoms/atoms-core.png", "Atoms core"),
    imageShot("work/atoms/atoms-core-2.png", "Atoms core detail"),
    imageShot("work/atoms/atoms-core-3.png", "Atoms core view"),
    imageShot("work/atoms/atoms-browser.png", "Atoms browser"),
    imageShot("work/atoms/atoms-onboarding-1.png", "Atoms onboarding 1"),
    imageShot("work/atoms/atoms-onboarding-2.png", "Atoms onboarding 2"),
    imageShot("work/atoms/atoms-onboarding-3.png", "Atoms onboarding 3"),
    imageShot("work/atoms/atoms-search.png", "Atoms search"),
    imageShot("work/atoms/atoms-search-2.png", "Atoms search detail"),
    imageShot("work/atoms/atoms-search-3.png", "Atoms search results"),
    imageShot("work/atoms/atoms-profile.png", "Atoms profile"),
    imageShot("work/atoms/atoms-extra-shots.png", "Atoms extra shots"),
  ],
  glass: [
    imageShot(
      "explorations/glass/liquid-glass-demo-banner.png",
      "Liquid Glass banner",
    ),
    videoShot(
      "explorations/glass/liquid-glass-preview-video.webm",
      "Liquid Glass preview",
      "explorations/glass/liquid-glass-demo-banner.png",
    ),
    imageShot("explorations/glass/liquid-glass-ring.png", "Liquid Glass ring"),
    imageShot(
      "explorations/glass/liquid-glass-preview-1.png",
      "Liquid Glass preview 1",
    ),
    imageShot(
      "explorations/glass/liquid-glass-preview-2.png",
      "Liquid Glass preview 2",
    ),
    videoShot(
      "explorations/glass/liquid-glass-demo.mp4",
      "Liquid Glass demo",
      "explorations/glass/liquid-glass-demo-banner.png",
    ),
  ],
  vinyl: [
    imageShot("explorations/vinyl/vinyl-player-cover.png", "Vinyl Player cover"),
    videoShot(
      "explorations/vinyl/vinyl-player-demo.mp4",
      "Vinyl Player demo",
      "explorations/vinyl/vinyl-player-cover.png",
    ),
    imageShot("explorations/vinyl/my-mind-vinyl.png", "Vinyl record artwork"),
    imageShot("explorations/vinyl/vinyl-framer-setup.png", "Vinyl Framer setup"),
    imageShot("explorations/vinyl/vinyl-player.png", "Vinyl player interface"),
    videoShot(
      "explorations/vinyl/vinyl-demo.webm",
      "Vinyl demo",
      "explorations/vinyl/vinyl-player-cover.png",
    ),
  ],
  "3d-to-ascii-viewer": [
    imageShot(
      "explorations/ascii/3d-ascii-demo-banner.png",
      "3D to ASCII banner",
    ),
    videoShot(
      "explorations/ascii/3d-ascii-demo.mp4",
      "3D to ASCII demo",
      "explorations/ascii/3d-ascii-demo-banner.png",
    ),
  ],
};

const ILLUSTRATION_SHOTS: WorkShot[] = [
  imageShot("illustrations/beckham.png", "Beckham illustration"),
  imageShot("illustrations/cassette-isometric.png", "Isometric cassette"),
  imageShot("illustrations/cassette.png", "Cassette illustration"),
  imageShot("illustrations/face-blue-dark.png", "Blue face illustration"),
  imageShot("illustrations/jake.png", "Jake illustration"),
  imageShot("illustrations/landscape.png", "Landscape illustration"),
  imageShot("illustrations/red-building.png", "Red building illustration"),
  imageShot("illustrations/tennis.png", "Tennis illustration"),
  imageShot("illustrations/woman.png", "Woman illustration"),
];

const EXPLORATION_TITLES: Record<string, string> = {
  glass: "Liquid Glass",
  vinyl: "Vinyl Player",
  "3d-to-ascii-viewer": "3D to ASCII",
};

function addShot(
  shots: WorkShot[],
  seen: Set<string>,
  src: string | null | undefined,
  alt: string,
  width?: number | null,
  height?: number | null,
) {
  if (!src || seen.has(src)) return;
  seen.add(src);
  shots.push({
    src,
    alt,
    width: width ?? undefined,
    height: height ?? undefined,
  });
}

function shotsFromProject(meta: PostMeta, post: PostDocument | null): WorkShot[] {
  const shots: WorkShot[] = [];
  const seen = new Set<string>();
  const title = meta.cardTitle || meta.title;

  addShot(
    shots,
    seen,
    meta.coverImage,
    title,
    meta.coverWidth,
    meta.coverHeight,
  );

  if (post) {
    for (const block of post.blocks) {
      if (block.type !== "media") continue;
      for (const item of block.items) {
        if (item.kind !== "image") continue;
        addShot(
          shots,
          seen,
          item.src,
          item.alt || title,
          item.width,
          item.height,
        );
      }
    }
  }

  return shots;
}

function shotsFor(meta: PostMeta, post: PostDocument | null): WorkShot[] {
  return CURATED_SHOTS[meta.slug] ?? shotsFromProject(meta, post);
}

export async function getWorkProjects(): Promise<WorkProject[]> {
  const index = await getContentIndex();

  const work = await Promise.all(
    index.work.map(async (meta) => {
      const post = await getPostBySlug("work", meta.slug);
      const liveLink = meta.liveLink;
      const locked = Boolean(meta.locked);

      return {
        id: meta.id,
        slug: meta.slug,
        title: meta.cardTitle || meta.title,
        description: meta.description,
        href: liveLink
          ? liveLink
          : locked
            ? undefined
            : `/work/${meta.slug}`,
        external: Boolean(liveLink),
        shots: shotsFor(meta, post),
      };
    }),
  );

  const explorations = index.explorations.map((meta) => ({
    id: meta.id,
    slug: meta.slug,
    title: EXPLORATION_TITLES[meta.slug] || meta.cardTitle || meta.title,
    description: meta.description,
    shots: shotsFor(meta, null),
  }));

  return [
    ...work,
    ...explorations,
    {
      id: "illustrations",
      slug: "illustrations",
      title: "Illustrations",
      description: "Illustration studies.",
      shots: ILLUSTRATION_SHOTS,
    },
  ];
}

export const MEDIA_CDN_BASE = "https://cdn.barthkosi.com";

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
  shots: WorkShot[];
};

function mediaUrl(path: string): string {
  return `${MEDIA_CDN_BASE}/${path}`;
}

function imageShot(
  path: string,
  alt: string,
  width: number,
  height: number,
): WorkShot {
  return { kind: "image", src: mediaUrl(path), alt, width, height };
}

function videoShot(
  path: string,
  alt: string,
  poster: string,
  width: number,
  height: number,
): WorkShot {
  return {
    kind: "video",
    src: mediaUrl(path),
    alt,
    poster: mediaUrl(poster),
    width,
    height,
  };
}

export const WORK_PROJECTS: WorkProject[] = [
  {
    id: "llygant",
    slug: "llygant",
    title: "LLYGANT",
    shots: [
      imageShot("work/llygant/llygant-cover.png", "LLYGANT cover", 1600, 900),
      videoShot(
        "work/llygant/llygant-glass-mark.mp4",
        "LLYGANT glass mark",
        "work/llygant/llygant-cover.png",
        1080,
        1350,
      ),
      imageShot("work/llygant/llygant-3d-logo.png", "LLYGANT 3D logo", 1024, 1024),
    ],
  },
  {
    id: "meji-meji",
    slug: "meji-meji",
    title: "Meji Meji",
    shots: [
      imageShot("work/meji-meji/cover.png", "Meji Meji cover", 1200, 800),
      videoShot(
        "work/meji-meji/meji-meji-browser-cloth.mp4",
        "Meji Meji browser cloth",
        "work/meji-meji/cover.png",
        1350,
        1080,
      ),
      imageShot("work/meji-meji/moodboard-collage.png", "Meji Meji moodboard", 1600, 900),
      imageShot("work/meji-meji/hats.png", "Meji Meji hats", 1463, 1024),
      imageShot("work/meji-meji/milo-hat.png", "Meji Meji Milo hat", 732, 1024),
      imageShot("work/meji-meji/tom-tom-hat.png", "Meji Meji Tom Tom hat", 732, 1024),
      imageShot("work/meji-meji/meji-meji-sticker.png", "Meji Meji sticker", 820, 1024),
    ],
  },
  {
    id: "spectrapay",
    slug: "spectrapay",
    title: "SpectraPay",
    shots: [
      imageShot("work/spectrapay/cover.png", "SpectraPay cover", 1600, 900),
      imageShot("work/spectrapay/spectrapay.png", "SpectraPay", 1920, 1080),
    ],
  },
  {
    id: "x402",
    slug: "x402",
    title: "x402",
    shots: [
      imageShot("work/x402/x402-cover.png", "x402 cover", 1440, 810),
      imageShot("work/x402/x402-banner.png", "x402 banner", 1440, 540),
      imageShot("work/x402/x402-01.png", "x402 screen 1", 1440, 810),
      imageShot("work/x402/x402-02.png", "x402 screen 2", 1440, 810),
      imageShot("work/x402/x402-03.png", "x402 screen 3", 1440, 810),
      imageShot("work/x402/x402-04.png", "x402 screen 4", 1440, 810),
      imageShot("work/x402/x402-05.png", "x402 screen 5", 1440, 810),
      imageShot("work/x402/x402-06.png", "x402 screen 6", 1440, 810),
      imageShot("work/x402/x402-07.png", "x402 screen 7", 1440, 810),
      imageShot("work/x402/x402-filtered.png", "x402 filtered view", 1440, 810),
    ],
  },
  {
    id: "explrar",
    slug: "explrar",
    title: "Explrar",
    shots: [
      imageShot("work/explrar/explrar-cover.png", "Explrar cover", 1600, 1000),
      imageShot("work/explrar/explrar-banner.png", "Explrar banner", 3840, 1440),
      imageShot("work/explrar/explrar-map.png", "Explrar map", 2160, 1215),
      imageShot("work/explrar/explrar-trip-plan.png", "Explrar trip plan", 2160, 1215),
      imageShot("work/explrar/explrar-activities.png", "Explrar activities", 2160, 1215),
      imageShot("work/explrar/explrar-badges.png", "Explrar badges", 2160, 1215),
      imageShot("work/explrar/explrar-homescreen.png", "Explrar home screen", 1080, 608),
      imageShot("work/explrar/explrar-homescreen-2.png", "Explrar home screen detail", 3840, 2880),
      imageShot("work/explrar/explrar-date-picker.png", "Explrar date picker", 2160, 1215),
      imageShot("work/explrar/explrar-itinerary-form.png", "Explrar itinerary form", 1080, 608),
      imageShot("work/explrar/explrar-widget-tutorial.png", "Explrar widget tutorial", 2160, 2160),
      imageShot("work/explrar/old-explrar.png", "Earlier Explrar screens", 2160, 1215),
    ],
  },
  {
    id: "bookworm",
    slug: "bookworm",
    title: "Bookworm",
    shots: [
      imageShot("work/bookworm/bw-cover.png", "Bookworm cover", 1080, 608),
      imageShot("work/bookworm/bw-showcase-1.png", "Bookworm showcase", 2528, 2528),
      imageShot("work/bookworm/bookworm-01.png", "Bookworm screen 1", 1440, 810),
      imageShot("work/bookworm/bookworm-02.png", "Bookworm screen 2", 1440, 810),
      imageShot("work/bookworm/bookworm-03.png", "Bookworm screen 3", 1440, 810),
      imageShot("work/bookworm/bw-collections-01.png", "Bookworm collections", 1440, 810),
      imageShot("work/bookworm/bw-collections-02.png", "Bookworm collections detail", 1440, 810),
    ],
  },
  {
    id: "sui-x-axelar",
    slug: "sui-x-axelar",
    title: "Sui x Axelar",
    shots: [
      imageShot("work/sui-axelar/sui-image-v1.png", "Sui x Axelar", 1080, 1520),
    ],
  },
  {
    id: "atoms",
    slug: "atoms",
    title: "Atoms",
    shots: [
      imageShot("work/atoms/atoms-cover.png", "Atoms cover", 1920, 1080),
      imageShot("work/atoms/atoms-demo.gif", "Atoms demo", 1920, 1080),
      imageShot("work/atoms/atoms-landing-hero.png", "Atoms landing hero", 1920, 1366),
      imageShot("work/atoms/atoms-desktop.png", "Atoms desktop", 1920, 1366),
      imageShot("work/atoms/atoms-core.png", "Atoms core", 1920, 1080),
      imageShot("work/atoms/atoms-core-2.png", "Atoms core detail", 1920, 1440),
      imageShot("work/atoms/atoms-core-3.png", "Atoms core view", 1920, 1440),
      imageShot("work/atoms/atoms-browser.png", "Atoms browser", 1920, 1080),
      imageShot("work/atoms/atoms-onboarding-1.png", "Atoms onboarding 1", 1920, 1080),
      imageShot("work/atoms/atoms-onboarding-2.png", "Atoms onboarding 2", 1920, 1080),
      imageShot("work/atoms/atoms-onboarding-3.png", "Atoms onboarding 3", 1920, 1080),
      imageShot("work/atoms/atoms-search.png", "Atoms search", 1920, 1920),
      imageShot("work/atoms/atoms-search-2.png", "Atoms search detail", 1920, 1080),
      imageShot("work/atoms/atoms-search-3.png", "Atoms search results", 1920, 1080),
      imageShot("work/atoms/atoms-profile.png", "Atoms profile", 1920, 1440),
      imageShot("work/atoms/atoms-extra-shots.png", "Atoms extra shots", 1920, 1440),
    ],
  },
  {
    id: "3d-to-ascii-viewer",
    slug: "3d-to-ascii-viewer",
    title: "3D to ASCII",
    shots: [
      imageShot("explorations/ascii/3d-ascii-demo-banner.png", "3D to ASCII banner", 1920, 1080),
      videoShot(
        "explorations/ascii/3d-ascii-demo.mp4",
        "3D to ASCII demo",
        "explorations/ascii/3d-ascii-demo-banner.png",
        1920,
        1080,
      ),
    ],
  },
  {
    id: "glass",
    slug: "glass",
    title: "Liquid Glass",
    shots: [
      imageShot("explorations/glass/liquid-glass-demo-banner.png", "Liquid Glass banner", 1920, 1080),
      videoShot(
        "explorations/glass/liquid-glass-preview-video.webm",
        "Liquid Glass preview",
        "explorations/glass/liquid-glass-demo-banner.png",
        1364,
        768,
      ),
      imageShot("explorations/glass/liquid-glass-ring.png", "Liquid Glass ring", 1366, 768),
      imageShot("explorations/glass/liquid-glass-preview-1.png", "Liquid Glass preview 1", 1440, 1080),
      imageShot("explorations/glass/liquid-glass-preview-2.png", "Liquid Glass preview 2", 1440, 1080),
      videoShot(
        "explorations/glass/liquid-glass-demo.mp4",
        "Liquid Glass demo",
        "explorations/glass/liquid-glass-demo-banner.png",
        1920,
        1080,
      ),
    ],
  },
  {
    id: "vinyl",
    slug: "vinyl",
    title: "Vinyl Player",
    shots: [
      imageShot("explorations/vinyl/vinyl-player-cover.png", "Vinyl Player cover", 1920, 1080),
      videoShot(
        "explorations/vinyl/vinyl-player-demo.mp4",
        "Vinyl Player demo",
        "explorations/vinyl/vinyl-player-cover.png",
        1920,
        1080,
      ),
      imageShot("explorations/vinyl/my-mind-vinyl.png", "Vinyl record artwork", 1366, 768),
      imageShot("explorations/vinyl/vinyl-framer-setup.png", "Vinyl Framer setup", 1366, 768),
      imageShot("explorations/vinyl/vinyl-player.png", "Vinyl player interface", 1200, 800),
      videoShot(
        "explorations/vinyl/vinyl-demo.webm",
        "Vinyl demo",
        "explorations/vinyl/vinyl-player-cover.png",
        886,
        886,
      ),
    ],
  },
  {
    id: "illustrations",
    slug: "illustrations",
    title: "Illustrations",
    shots: [
      imageShot("illustrations/beckham.png", "Beckham illustration", 1080, 1440),
      imageShot("illustrations/cassette-isometric.png", "Isometric cassette", 1024, 1024),
      imageShot("illustrations/cassette.png", "Cassette illustration", 1024, 1024),
      imageShot("illustrations/face-blue-dark.png", "Blue face illustration", 1080, 1080),
      imageShot("illustrations/jake.png", "Jake illustration", 1024, 1024),
      imageShot("illustrations/landscape.png", "Landscape illustration", 1082, 1444),
      imageShot("illustrations/red-building.png", "Red building illustration", 1024, 1451),
      imageShot("illustrations/tennis.png", "Tennis illustration", 1024, 1539),
      imageShot("illustrations/woman.png", "Woman illustration", 1080, 1440),
    ],
  },
];

export async function getWorkProjects(): Promise<WorkProject[]> {
  return WORK_PROJECTS;
}

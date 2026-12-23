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

export const WORK_PROJECTS: WorkProject[] = [
  {
    id: "llygant",
    slug: "llygant",
    title: "LLYGANT",
    shots: [
      imageShot("work/llygant/llygant-cover.png", "LLYGANT cover"),
      videoShot(
        "work/llygant/llygant-glass-mark.mp4",
        "LLYGANT glass mark",
        "work/llygant/llygant-cover.png",
      ),
      imageShot("work/llygant/llygant-3d-logo.png", "LLYGANT 3D logo"),
    ],
  },
  {
    id: "meji-meji",
    slug: "meji-meji",
    title: "Meji Meji",
    shots: [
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
  },
  {
    id: "spectrapay",
    slug: "spectrapay",
    title: "SpectraPay",
    shots: [
      imageShot("work/spectrapay/cover.png", "SpectraPay cover"),
      imageShot("work/spectrapay/spectrapay.png", "SpectraPay"),
    ],
  },
  {
    id: "x402",
    slug: "x402",
    title: "x402",
    shots: [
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
  },
  {
    id: "explrar",
    slug: "explrar",
    title: "Explrar",
    shots: [
      imageShot("work/explrar/explrar-cover.png", "Explrar cover"),
      imageShot("work/explrar/explrar-banner.png", "Explrar banner"),
      imageShot("work/explrar/explrar-map.png", "Explrar map"),
      imageShot("work/explrar/explrar-trip-plan.png", "Explrar trip plan"),
      imageShot("work/explrar/explrar-activities.png", "Explrar activities"),
      imageShot("work/explrar/explrar-badges.png", "Explrar badges"),
      imageShot("work/explrar/explrar-homescreen.png", "Explrar home screen"),
      imageShot(
        "work/explrar/explrar-homescreen-2.png",
        "Explrar home screen detail",
      ),
      imageShot("work/explrar/explrar-date-picker.png", "Explrar date picker"),
      imageShot(
        "work/explrar/explrar-itinerary-form.png",
        "Explrar itinerary form",
      ),
      imageShot(
        "work/explrar/explrar-widget-tutorial.png",
        "Explrar widget tutorial",
      ),
      imageShot("work/explrar/old-explrar.png", "Earlier Explrar screens"),
    ],
  },
  {
    id: "bookworm",
    slug: "bookworm",
    title: "Bookworm",
    shots: [
      imageShot("work/bookworm/bw-cover.png", "Bookworm cover"),
      imageShot("work/bookworm/bw-showcase-1.png", "Bookworm showcase"),
      imageShot("work/bookworm/bookworm-01.png", "Bookworm screen 1"),
      imageShot("work/bookworm/bookworm-02.png", "Bookworm screen 2"),
      imageShot("work/bookworm/bookworm-03.png", "Bookworm screen 3"),
      imageShot("work/bookworm/bw-collections-01.png", "Bookworm collections"),
      imageShot(
        "work/bookworm/bw-collections-02.png",
        "Bookworm collections detail",
      ),
    ],
  },
  {
    id: "sui-x-axelar",
    slug: "sui-x-axelar",
    title: "Sui x Axelar",
    shots: [
      imageShot("work/sui-axelar/sui-image-v1.png", "Sui x Axelar"),
    ],
  },
  {
    id: "atoms",
    slug: "atoms",
    title: "Atoms",
    shots: [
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
  },
  {
    id: "3d-to-ascii-viewer",
    slug: "3d-to-ascii-viewer",
    title: "3D to ASCII",
    shots: [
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
  },
  {
    id: "glass",
    slug: "glass",
    title: "Liquid Glass",
    shots: [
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
  },
  {
    id: "vinyl",
    slug: "vinyl",
    title: "Vinyl Player",
    shots: [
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
  },
  {
    id: "illustrations",
    slug: "illustrations",
    title: "Illustrations",
    shots: [
      imageShot("illustrations/beckham.png", "Beckham illustration"),
      imageShot("illustrations/cassette-isometric.png", "Isometric cassette"),
      imageShot("illustrations/cassette.png", "Cassette illustration"),
      imageShot("illustrations/face-blue-dark.png", "Blue face illustration"),
      imageShot("illustrations/jake.png", "Jake illustration"),
      imageShot("illustrations/landscape.png", "Landscape illustration"),
      imageShot("illustrations/red-building.png", "Red building illustration"),
      imageShot("illustrations/tennis.png", "Tennis illustration"),
      imageShot("illustrations/woman.png", "Woman illustration"),
    ],
  },
];

export async function getWorkProjects(): Promise<WorkProject[]> {
  return WORK_PROJECTS;
}

import { getContentIndex, getPostBySlug } from "@/lib/content-store";
import type { PostDocument, PostMeta } from "@/lib/content-types";

export type WorkShot = {
  src: string;
  alt: string;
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

export async function getWorkProjects(): Promise<WorkProject[]> {
  const index = await getContentIndex();

  return Promise.all(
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
        shots: shotsFromProject(meta, post),
      };
    }),
  );
}

import { Fragment, type ReactNode } from "react";
import { preconnect, preload } from "react-dom";
import { BlogCodeBlock } from "@/components/interface/BlogCodeBlock";
import { BlogListBlock } from "@/components/interface/BlogListBlock";
import { BlogMediaBlock } from "@/components/interface/BlogMediaBlock";
import {
  BlogBold,
  BlogInlineCode,
  BlogItalic,
  BlogLink,
  BlogStrikethrough,
} from "@/components/interface/BlogRichText";
import {
  BlogTextBlock,
  mapNotionHeadingLevel,
} from "@/components/interface/BlogTextBlock";
import { Navigation } from "@/components/interface/Navigation";
import {
  type ContentBlock,
  formatPostDate,
  type PostDocument,
  type RichTextSpan,
} from "@/lib/content-types";
import { getOptimizedImageProps, MEDIA_CDN_BASE } from "@/lib/media";

const VIDEO_EXT_RE = /\.(mp4|webm|mov)(\?.*)?$/i;
const COVER_IMAGE_WIDTHS = [640, 1080, 1600] as const;
const COVER_IMAGE_SIZES =
  "(min-width: 1024px) 960px, (min-width: 768px) calc(100vw - 64px), calc(100vw - 32px)";

function renderTextWithLineBreaks(text: string): ReactNode {
  if (!text.includes("\n")) return text;
  const parts = text.split("\n");
  return parts.map((part, index) => (
    <Fragment key={index}>
      {part}
      {index < parts.length - 1 ? <br /> : null}
    </Fragment>
  ));
}

function renderRichText(spans: RichTextSpan[]): ReactNode {
  return spans.map((span, index) => {
    let node: ReactNode = renderTextWithLineBreaks(span.text);

    if (span.code) {
      node = <BlogInlineCode>{node}</BlogInlineCode>;
    }
    if (span.bold) {
      node = <BlogBold>{node}</BlogBold>;
    }
    if (span.italic) {
      node = <BlogItalic>{node}</BlogItalic>;
    }
    if (span.strikethrough) {
      node = <BlogStrikethrough>{node}</BlogStrikethrough>;
    }
    if (span.href) {
      const isExternal = /^https?:\/\//i.test(span.href);
      node = (
        <BlogLink
          href={span.href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
        >
          {node}
        </BlogLink>
      );
    }

    return <Fragment key={index}>{node}</Fragment>;
  });
}

function renderBlock(
  block: ContentBlock,
  index: number,
  blocks: ContentBlock[],
  isShowcase: boolean,
  hasCover: boolean,
): ReactNode {
  if (block.type === "heading") {
    return (
      <BlogTextBlock
        key={index}
        variant="Heading"
        type={mapNotionHeadingLevel(block.level)}
        heading={renderRichText(block.richText)}
      />
    );
  }

  if (block.type === "paragraph") {
    return (
      <BlogTextBlock
        key={index}
        variant="Body"
        type="Paragraph"
        body={renderRichText(block.richText)}
      />
    );
  }

  if (block.type === "quote") {
    return (
      <BlogTextBlock
        key={index}
        variant="Quote"
        type="Paragraph"
        body={renderRichText(block.richText)}
        author={block.author}
      />
    );
  }

  if (block.type === "callout") {
    return (
      <BlogTextBlock
        key={index}
        variant="Callout"
        type="Paragraph"
        body={renderRichText(block.richText)}
      />
    );
  }

  if (block.type === "media") {
    const hasMediaBefore = blocks[index - 1]?.type === "media";
    const hasMediaAfter = blocks[index + 1]?.type === "media";
    return (
      <BlogMediaBlock
        key={index}
        items={block.items}
        hasMediaBefore={hasMediaBefore}
        hasMediaAfter={hasMediaAfter}
        isShowcase={isShowcase}
        priority={!hasCover && index === 0}
      />
    );
  }

  if (block.type === "bulleted_list") {
    return (
      <BlogListBlock
        key={index}
        variant="bullet"
        items={block.items.map((item) => renderRichText(item))}
      />
    );
  }

  if (block.type === "numbered_list") {
    return (
      <BlogListBlock
        key={index}
        variant="numbered"
        items={block.items.map((item) => renderRichText(item))}
      />
    );
  }

  if (block.type === "code") {
    return (
      <BlogCodeBlock
        key={index}
        language={block.language}
        code={block.code}
      />
    );
  }

  return null;
}

export function BlogPostRenderer({ post }: { post: PostDocument }) {
  preload("/pt-init.js?v=2", { as: "script", fetchPriority: "high" });
  preconnect(MEDIA_CDN_BASE);
  if (post.meta.coverImage) {
    try {
      const origin = new URL(post.meta.coverImage).origin;
      if (origin && origin !== MEDIA_CDN_BASE) {
        preconnect(origin);
      }
    } catch {
      // Relative cover image URL needs no cross-origin preconnect.
    }
  }

  const formattedDate = formatPostDate(post.meta.date);
  const hasCover = Boolean(post.meta.coverImage);
  const coverIsVideo =
    Boolean(post.meta.coverImage) &&
    VIDEO_EXT_RE.test(post.meta.coverImage ?? "");
  const isShowcase = post.meta.layout === "showcase";

  const coverImgProps =
    hasCover && !coverIsVideo && post.meta.coverImage
      ? getOptimizedImageProps({
          src: post.meta.coverImage,
          widths: COVER_IMAGE_WIDTHS,
          sizes: COVER_IMAGE_SIZES,
          maxWidth: post.meta.coverWidth,
        })
      : null;

  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center bg-background-primary px-4 pt-[calc(120px+var(--safe-area-top))] pb-[calc(1rem+var(--safe-area-bottom))] md:px-8 md:pb-[calc(2rem+var(--safe-area-bottom))]">
      <Navigation />
      <main className="relative z-[1] flex w-full shrink-0 flex-col items-center gap-8 md:gap-12 lg:gap-16">
        <div className="relative flex w-full max-w-[960px] shrink-0 flex-col items-center gap-12">
          <div className="relative flex w-full max-w-[720px] shrink-0 flex-col items-center gap-5">
            {formattedDate && (
              <time
                dateTime={post.meta.date ?? undefined}
                className="label-sm block w-full shrink-0 text-center text-content-tertiary"
              >
                {formattedDate}
              </time>
            )}
            <BlogTextBlock
              variant="Heading"
              type="h1"
              heading={post.meta.title}
            />
            {post.meta.description && (
              <p className="label-lg w-full max-w-[624px] shrink-0 text-center text-content-tertiary">
                {post.meta.description}
              </p>
            )}
          </div>
          {hasCover && post.meta.coverImage && (
            <figure className="relative aspect-[240/135] w-full shrink-0 overflow-clip rounded-[16px] bg-background-tertiary">
              {coverIsVideo ? (
                <video
                  src={post.meta.coverImage}
                  aria-label={post.meta.title}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="pointer-events-none absolute inset-0 size-full max-w-none rounded-[16px] object-cover"
                />
              ) : (
                coverImgProps && (
                  <img
                    {...coverImgProps}
                    alt={post.meta.title}
                    width={post.meta.coverWidth ?? undefined}
                    height={post.meta.coverHeight ?? undefined}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 size-full max-w-none rounded-[16px] object-cover"
                  />
                )
              )}
            </figure>
          )}
        </div>

        <article
          className={`relative flex w-full shrink-0 flex-col items-start ${
            isShowcase ? "max-w-[1600px]" : "max-w-[640px]"
          }`}
        >
          {post.blocks.map((block, index) =>
            renderBlock(block, index, post.blocks, isShowcase, hasCover),
          )}
        </article>
      </main>
      <script src="/pt-init.js?v=2" async fetchPriority="high" />
    </div>
  );
}

import type { CSSProperties } from "react";

/**
 * A wide photo with rounded corners (board L-14, L-24). `src` is the file's path without its size or extension
 * ("/images/01-terraced-street"); `widths` lists the sizes made for it (docs/assets/README.md, "Web copies of the photos"):
 * each is a WebP with a JPEG fallback of the smallest size. `height` is the figure's height from `md`; `phoneHeight`
 * is its height on a phone (the board's 260 px). The photo is cropped to fill, never stretched. The caller gives the alt
 * text, which says "Illustrative photo: ..." (FE-94); the band itself carries no caption and no AI line (D-4).
 */
export function PhotoBand({
    src,
    widths,
    alt,
    height,
    phoneHeight = 260,
    sizes = "(min-width: 1280px) 1152px, 100vw",
    objectPosition,
    radius = "xl",
    className = "",
}: {
    src: string;
    widths: readonly number[];
    alt: string;
    height: number;
    phoneHeight?: number;
    sizes?: string;
    objectPosition?: string;
    /** The corner radius from `md`: 24 px ("xl", the street band) or 16 px ("lg", the kitchen photo). Phones use 16 px. */
    radius?: "lg" | "xl";
    className?: string;
}) {
    const smallest = Math.min(...widths);
    const set = (ext: string) => widths.map((w) => `${src}-${w}.${ext} ${w}w`).join(", ");
    const style = {
        "--photo-h": `${phoneHeight}px`,
        "--photo-h-md": `${height}px`,
    } as CSSProperties;
    return (
        <figure
            style={style}
            className={`relative m-0 h-(--photo-h) overflow-hidden rounded-(--border-radius-lg) bg-(--color-bg-tint-sage) md:h-(--photo-h-md) ${radius === "xl" ? "md:rounded-(--border-radius-xl)" : ""} ${className}`}
        >
            <picture>
                <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
                <img
                    src={`${src}-${smallest}.jpg`}
                    srcSet={set("jpg")}
                    sizes={sizes}
                    alt={alt}
                    loading="lazy"
                    decoding="async"
                    className="block size-full object-cover"
                    style={objectPosition === undefined ? undefined : { objectPosition }}
                />
            </picture>
        </figure>
    );
}

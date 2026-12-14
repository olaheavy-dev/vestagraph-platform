import type { ComponentPropsWithoutRef } from "react";

/**
 * The page's content width (board S-2). "landing" is the shared 1200 px rail, centred, with 40 px sides from `lg`, 32 from
 * `md` and 20 on phones (FE-120, 14 Dec 2026; it was 1152 px with 64 / 32 / 16 px gutters, FE-92), the same rail as the
 * shell's header and footer and every page's own content. "inner" is the board's
 * 720 px column (border-box, so 624 px of text at 48 px padding, 16 on phones), centred. The utilities are in globals.css.
 */
export function Container({
    width,
    className,
    ...rest
}: { width: "landing" | "inner" } & ComponentPropsWithoutRef<"div">) {
    const base = width === "landing" ? "container-landing" : "container-inner";
    return (
        <div
            data-container={width}
            className={className === undefined ? base : `${base} ${className}`}
            {...rest}
        />
    );
}

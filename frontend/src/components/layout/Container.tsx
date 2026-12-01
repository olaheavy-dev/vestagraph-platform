import type { ComponentPropsWithoutRef } from "react";

/**
 * The page's content width (board S-2). "landing" is 1152 px and centred, with 64 px gutters from `lg`, 32 from `md` and
 * 16 on phones, and it stays 1152 above 1280 px (the boards stop at 1280; agent's call, FE-92). "inner" is the board's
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

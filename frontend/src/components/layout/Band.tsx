import type { ComponentPropsWithoutRef } from "react";

/**
 * A full-width band of the landing's rhythm (board L-13, L-26). "page" is the page colour; "cream" is the cream band with
 * a hairline at the top and bottom when `hairlines` is set. `radiance` paints the mint and sky wash on this band itself:
 * the shell already paints it behind the header and the first band (so the glass header sits over it), so most bands
 * leave it off. Vertical padding is the caller's (64 to 72 px on the boards). It renders a `section` when it is given an
 * accessible name, otherwise a plain `div`.
 */
export function Band({
    tone,
    radiance = false,
    hairlines = false,
    className,
    children,
    ...rest
}: {
    tone: "page" | "cream";
    radiance?: boolean;
    hairlines?: boolean;
} & ComponentPropsWithoutRef<"section">) {
    const classes = [
        tone === "cream" ? "bg-band" : "",
        radiance ? "surface-page" : "",
        hairlines ? "border-y border-(--color-hairline)" : "",
        className ?? "",
    ]
        .filter(Boolean)
        .join(" ");
    const named = rest["aria-labelledby"] !== undefined || rest["aria-label"] !== undefined;
    const Tag = named ? "section" : "div";
    return (
        <Tag data-band={tone} className={classes || undefined} {...rest}>
            {children}
        </Tag>
    );
}

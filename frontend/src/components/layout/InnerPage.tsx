import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "./Container";

/**
 * The frame of an inner page (the 404 page and Check an area before a result is found (AreaCheck.tsx); board HW-1 to HW-4; How it works, the Privacy notice and the other pages have their own layouts since #593, #605 and batch 4):
 * the centred 720 px column, a "← Back to Vestagraph" link, the page title and a lead line. Each child `section` gets a
 * divider above its heading and the board's heading and body sizes from globals.css (`.inner-page`).
 */
// Without the back link (the 404 page) the title keeps the place it has on the other pages: the link's 44 px and the 8 px under it
// become top padding (0.5rem + 2.75rem + 0.5rem = 3.75rem), so the heading is not tucked under the header.
export function InnerPage({
    title,
    intro,
    back = true,
    children,
}: {
    title: string;
    intro?: ReactNode;
    back?: boolean;
    children?: ReactNode;
}) {
    return (
        <Container
            width="inner"
            className={`inner-page flex flex-col gap-5 pb-7 md:gap-8 md:pb-10 ${back ? "pt-2" : "pt-15"}`}
        >
            <div data-page-head="" className="flex flex-col gap-2">
                {back ? (
                    <Link
                        href="/"

                        className="text-link inline-flex min-h-11 items-center self-start text-base font-medium md:text-[1.0625rem]"
                    >
                        ← Back to Vestagraph
                    </Link>
                ) : null}
                <h1 className="type-page-title">{title}</h1>
                {intro === undefined ? null : <p className="type-lead">{intro}</p>}
            </div>
            {children}
        </Container>
    );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "./Container";

/**
 * The frame of an inner page (board HW-1 to HW-4). Its one remaining user is Check an area before a result is found (AreaCheck.tsx: the
 * form and the state cards). How it works (#593), the Privacy notice (#605) and the 404 page (#608) have their own layouts, and #606
 * removed the Accessibility statement. Its section styles (globals.css `.inner-page`) have no user now (#620).
 * the centred 720 px column, a "← Back to Vestagraph" link, the page title and a lead line. Each child `section` gets a
 * divider above its heading and the board's heading and body sizes from globals.css (`.inner-page`).
 */
export function InnerPage({
    title,
    intro,
    children,
}: {
    title: string;
    intro?: ReactNode;
    children?: ReactNode;
}) {
    return (
        <Container
            width="inner"
            className="inner-page flex flex-col gap-5 pt-2 pb-7 md:gap-8 md:pb-10"
        >
            <div data-page-head="" className="flex flex-col gap-2">
                <Link
                    href="/"
                    className="text-link inline-flex min-h-11 items-center self-start text-base font-medium md:text-[1.0625rem]"
                >
                    ← Back to Vestagraph
                </Link>
                <h1 className="type-page-title">{title}</h1>
                {intro === undefined ? null : <p className="type-lead">{intro}</p>}
            </div>
            {children}
        </Container>
    );
}

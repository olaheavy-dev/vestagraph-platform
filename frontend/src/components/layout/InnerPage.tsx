import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "./Container";

/**
 * The frame of an inner page (board HW-1 to HW-4): the centred 720 px column, a "← Back to Vestagraph" link, the page title and an
 * optional lead line. The heading and body sizes inside it come from globals.css (`.inner-page`; a direct child `section` also gets a
 * divider). 14 Dec 2026: no page uses it any more. Its last user, Check an area before a result, moved to the 1200 px rail (FE-122) with
 * its own frame (AreaCheck.tsx), which keeps the `.inner-page` class so the state cards' h2 and paragraph styles stay (pinned in
 * inner-pages.spec.ts). #620 decides whether InnerPage and those styles go. How it works (#593), the Privacy notice (#605) and the 404
 * page (#608) have their own layouts, and #606 removed the Accessibility statement.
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

import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "./Container";

/**
 * The frame of an inner page (How it works, Privacy notice, Accessibility, the stubs, the 404 page; board HW-1 to HW-4):
 * the centred 720 px column, a "← Back to Vestagraph" link, the page title and a lead line. Each child `section` gets a
 * divider above its heading and the board's heading and body sizes from globals.css (`.inner-page`).
 */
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
            className="inner-page flex flex-col gap-5 pt-2 pb-7 md:gap-8 md:pb-10"
        >
            <div className="flex flex-col gap-2">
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

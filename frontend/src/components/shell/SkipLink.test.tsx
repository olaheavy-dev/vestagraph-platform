import { render, screen } from "@testing-library/react";
import { SkipLink } from "./SkipLink";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

describe("SkipLink", () => {
    it("is a link to #main named 'Skip to main content'", () => {
        render(<SkipLink />);
        const link = screen.getByRole("link", { name: "Skip to main content" });
        expect(link).toHaveAttribute("href", "#main");
    });

    it("comes first in the focus order, before the header and footer links", () => {
        const { container } = render(
            <>
                <SkipLink />
                <SiteHeader />
                <main id="main">
                    <input aria-label="a field" />
                </main>
                <SiteFooter />
            </>,
        );
        const focusable = container.querySelectorAll<HTMLElement>("a[href], button, input");
        expect(focusable[0]).toBe(screen.getByRole("link", { name: "Skip to main content" }));
    });
});

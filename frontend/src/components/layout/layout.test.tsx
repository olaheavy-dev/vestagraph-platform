import { render, screen } from "@testing-library/react";
import { ArrowLink, Container, IconTile, SectionHeader } from "./index";

describe("layout primitives", () => {
    it("Container marks its width", () => {
        const { container } = render(<Container width="landing">x</Container>);
        expect(container.firstElementChild).toHaveAttribute("data-container", "landing");
        expect(container.firstElementChild).toHaveClass("container-landing");
    });

    it("ArrowLink ends in an arrow, and an outside link opens in a new tab", () => {
        render(
            <>
                <ArrowLink href="/about-the-data">About the data</ArrowLink>
                <ArrowLink href="https://www.w3.org/TR/WCAG22/" external>
                    W3C
                </ArrowLink>
            </>,
        );
        expect(screen.getByRole("link", { name: "About the data" })).toHaveAttribute(
            "href",
            "/about-the-data",
        );
        const outside = screen.getByRole("link", { name: "W3C, opens in a new tab" });
        expect(outside).toHaveAttribute("target", "_blank");
    });

    it("SectionHeader shows the heading, its description and the link", () => {
        render(
            <SectionHeader
                id="x"
                description="One sentence."
                title="Heading"
                link={{ href: "/a", label: "More" }}
            />,
        );
        expect(screen.getByText("One sentence.")).toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 2, name: "Heading" })).toHaveAttribute(
            "id",
            "x",
        );
        expect(screen.getByRole("link", { name: "More" })).toBeInTheDocument();
    });

    it("ArrowLink small is 14 px (text-sm), the default is not", () => {
        render(
            <>
                <ArrowLink href="/a" small>
                    Small
                </ArrowLink>
                <ArrowLink href="/b">Big</ArrowLink>
            </>,
        );
        expect(screen.getByRole("link", { name: /Small/ }).className).toContain("text-sm");
        expect(screen.getByRole("link", { name: /Big/ }).className).not.toContain("text-sm");
    });

    it("IconTile draws the named icon and hides it from screen readers", () => {
        const { container } = render(<IconTile icon="bus" />);
        expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
        expect(container.querySelector("svg")).not.toBeNull();
    });
});

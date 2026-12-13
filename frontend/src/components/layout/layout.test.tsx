import { render, screen } from "@testing-library/react";
import { ArrowLink, Band, Container, IconTile, InnerPage, SectionHeader } from "./index";

describe("layout primitives", () => {
    it("Container marks its width", () => {
        const { container } = render(<Container width="landing">x</Container>);
        expect(container.firstElementChild).toHaveAttribute("data-container", "landing");
        expect(container.firstElementChild).toHaveClass("container-landing");
    });

    it("Band renders a section when named and marks its tone", () => {
        render(
            <Band tone="cream" hairlines aria-labelledby="h">
                <h2 id="h">T</h2>
            </Band>,
        );
        expect(screen.getByRole("region", { name: "T" })).toHaveAttribute("data-band", "cream");
    });

    it("InnerPage has one h1, a lead, a back link and puts sections in the 720 px column", () => {
        const { container } = render(
            <InnerPage title="A page" intro="Lead.">
                <section>
                    <h2>Part</h2>
                </section>
            </InnerPage>,
        );
        expect(screen.getByRole("heading", { level: 1, name: "A page" })).toBeInTheDocument();
        expect(screen.getByText("Lead.")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
        expect(
            container.querySelector("[data-container=inner].inner-page > section"),
        ).not.toBeNull();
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

    it("InnerPage without the back link keeps the title where the other pages have it (3.75rem above)", () => {
        const { container: withBack } = render(<InnerPage title="A">x</InnerPage>);
        expect(withBack.firstElementChild!.className).toContain("pt-2");
        const { container } = render(
            <InnerPage title="A" back={false}>
                x
            </InnerPage>,
        );
        expect(container.firstElementChild!.className).toContain("pt-15");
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

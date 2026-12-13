import { render, screen } from "@testing-library/react";
import { StateNotice } from "./StateNotice";

describe("StateNotice", () => {
    it("is one region named by its own heading, with no duplicate label", () => {
        const { container } = render(<StateNotice title="Couldn't load this" cause="Why." />);
        const region = screen.getByRole("region", { name: "Couldn't load this" });
        expect(region).not.toHaveAttribute("aria-label");
        const heading = screen.getByRole("heading", { name: "Couldn't load this" });
        expect(region.getAttribute("aria-labelledby")).toBe(heading.id);
        expect(container.querySelectorAll("[aria-label]")).toHaveLength(0);
    });

    it("tells missing data, an unsupported place and a failed request apart by its v3 surface (pilot direction, 'Errors and missing data')", () => {
        const { rerender } = render(
            <StateNotice title="We don't know this postcode yet" tone="gap" />,
        );
        const section = () => screen.getByRole("region");
        expect(section().className).toMatch(/atlas-gap/);
        expect(section()).toHaveAttribute("data-tone", "gap");
        rerender(<StateNotice title="Not yet covered" tone="unsupported" />);
        expect(section().className).toMatch(/border-\(--color-border-complement\)/);
        rerender(<StateNotice title="We can't look up postcodes right now" tone="failed" />);
        expect(section().className).toMatch(/border-l-\(--color-status-warning\)/);
        // The words never change with the look.
        expect(screen.getByRole("heading")).toHaveTextContent(
            "We can't look up postcodes right now",
        );
    });

    it("lets the global focus ring show on the heading that takes focus (WCAG 2.4.7), in light as in dark", () => {
        render(<StateNotice title="Couldn't load this" />);
        // `outline-none` would hide the ring the project's :focus-visible rule draws (globals.css).
        expect(screen.getByRole("heading").className).not.toMatch(/outline-none/);
    });
});

import { render, screen } from "@testing-library/react";

import Loading from "./loading";

describe("the route loading state (#608)", () => {
    it("announces one polite status and hides its skeletons from screen readers", () => {
        const { container } = render(<Loading />);
        const status = screen.getByRole("status");
        expect(status).toHaveTextContent("Loading the page…");
        expect(status).not.toHaveTextContent("Checking official records");
        expect(container.querySelector("[data-loading-head]")).not.toBeNull();
        const skeletons = container.querySelector("[data-loading-skeletons]")!;
        expect(skeletons).toHaveAttribute("aria-hidden", "true");
        expect(skeletons.querySelectorAll(".vg-skeleton").length).toBeGreaterThan(0);
        expect(container.querySelector(".vg-loader-progress")).toHaveAttribute(
            "aria-hidden",
            "true",
        );
    });

    it("adds no heading, so the page that arrives keeps the one h1", () => {
        render(<Loading />);
        expect(screen.queryAllByRole("heading")).toHaveLength(0);
    });
});

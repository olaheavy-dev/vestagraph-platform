import { render, screen } from "@testing-library/react";
import { PLACEHOLDERS } from "@/lib/placeholders";
import Area from "./page";

describe("Check an area page", () => {
    it("has one main heading, a back link and the postcode form, and no draft marker (FE-105)", () => {
        render(<Area />);
        expect(
            screen.getByRole("heading", { level: 1, name: "Check an area" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "← Back to Vestagraph" })).toHaveAttribute(
            "href",
            "/",
        );
        expect(screen.getByLabelText("Postcode")).toBeInTheDocument();
        expect(screen.queryByText(PLACEHOLDERS.pageNotBuilt)).toBeNull();
        expect(document.querySelector("[data-placeholder]")).toBeNull();
    });
});

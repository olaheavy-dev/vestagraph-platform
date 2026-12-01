import { render, screen } from "@testing-library/react";
import { Questions } from "./Questions";

describe("Questions", () => {
    it("answers Do you keep my search? (LAND-19)", () => {
        render(<Questions />);
        expect(screen.getByText("Do you keep my search?")).toBeInTheDocument();
        expect(
            screen.getByText(
                "No. What you type, a postcode or a place name, is only used to show your result. We don’t keep it or link it to you.",
            ),
        ).toBeInTheDocument();
    });
});

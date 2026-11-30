import { render, screen } from "@testing-library/react";
import Home from "./page";

describe("Home", () => {
    it("has one main heading", () => {
        render(<Home />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });
});

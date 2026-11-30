import { render, screen } from "@testing-library/react";
import { AreaFragment, readFragment } from "./AreaFragment";

describe("readFragment", () => {
    it("reads a postcode value", () => {
        expect(readFragment("#postcode=SW1A%201AA")).toEqual({
            kind: "postcode",
            value: "SW1A 1AA",
        });
    });
    it("reads the sample fragment", () => {
        expect(readFragment("#sample")).toEqual({ kind: "sample" });
    });
    it("returns none for an empty or unknown fragment", () => {
        expect(readFragment("")).toEqual({ kind: "none" });
        expect(readFragment("#other=1")).toEqual({ kind: "none" });
    });
    it("does not throw on a malformed % sequence and shows the raw text", () => {
        expect(readFragment("#postcode=%E0%A4%A")).toEqual({ kind: "postcode", value: "%E0%A4%A" });
    });
});

describe("AreaFragment", () => {
    afterEach(() => {
        window.location.hash = "";
    });

    it("shows a typed postcode back as plain text, escaped, in a labelled element", () => {
        window.location.hash = "#postcode=" + encodeURIComponent("<b>x</b>");
        const { container } = render(<AreaFragment />);
        expect(screen.getByText("<b>x</b>")).toBeInTheDocument();
        expect(container.querySelector("b")).toBeNull();
        expect(screen.getByText("Postcode")).toBeInTheDocument();
    });

    it("labels the sample area 'Sample data' (LAND-04)", () => {
        window.location.hash = "#sample";
        render(<AreaFragment />);
        expect(screen.getByText("Sample data")).toBeInTheDocument();
    });

    it("shows nothing with no fragment", () => {
        const { container } = render(<AreaFragment />);
        expect(container).toBeEmptyDOMElement();
    });

    it("does not crash on a malformed fragment", () => {
        window.location.hash = "#postcode=%";
        render(<AreaFragment />);
        expect(screen.getByText("%")).toBeInTheDocument();
    });
});

import { render, screen, within } from "@testing-library/react";
import { STEP_ART_LABELS } from "@/components/art/StepArt";
import { HowItWorks } from "./HowItWorks";

describe("HowItWorks", () => {
    it("reads as LAND-18 and links How it works (LAND-26)", () => {
        render(<HowItWorks />);
        expect(screen.getByRole("heading", { level: 2, name: "How it works" })).toBeInTheDocument();
        expect(screen.getByText("Type a postcode or town")).toBeInTheDocument();
        expect(
            screen.getByText(
                "Any postcode, town or city in England. No account, nothing to install.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByText("See what’s around")).toBeInTheDocument();
        expect(
            screen.getByText(
                "For a postcode: transport, shops, parks, health, schools, places of worship, flood risk and recorded crime. For a town or city: its council’s published figures. Each with its source.",
            ),
        ).toBeInTheDocument();
        const link = screen.getByRole("link", { name: "More on how it works" });
        expect(link).toHaveAttribute("href", "/how-it-works");
        expect(link).toHaveTextContent("More on how it works →");
    });

    it("has two steps (step 3 is hidden until printing is built, 0071), each with its drawing and its number (L-11, L-12)", () => {
        render(<HowItWorks />);
        const steps = screen.getAllByRole("listitem");
        expect(steps).toHaveLength(2);
        for (const [index, step] of steps.entries()) {
            const n = (index + 1) as 1 | 2;
            expect(within(step).getAllByRole("img")[0]).toHaveAccessibleName(STEP_ART_LABELS[n]);
            expect(within(step).getByText(String(n), { exact: true })).toBeInTheDocument();
        }
    });

    it("does not show the print step until printing is built (LAND-32 withdrawn, 0071)", () => {
        render(<HowItWorks />);
        expect(screen.queryByText("Print or save it")).toBeNull();
        expect(screen.queryByText("Coming next")).toBeNull();
    });

    it("puts the park bench in two places by width and the terraced street below, all illustrative (#581)", () => {
        const { container } = render(<HowItWorks />);
        const photos = [...container.querySelectorAll("figure img")];
        expect(photos.map((img) => img.getAttribute("src"))).toEqual([
            "/images/08-park-bench-600.jpg",
            "/images/08-park-bench-600.jpg",
            "/images/01-terraced-street-800.jpg",
        ]);
        for (const img of photos) expect(img.getAttribute("alt")).toMatch(/^Illustrative photo: /);
        expect(container.querySelector("figcaption")).toBeNull();
        // The first copy sits inside step 2 and is for tablet and phone; the second is the desktop's, outside the list.
        const steps = screen.getAllByRole("listitem");
        expect(steps[1]!.contains(photos[0]!)).toBe(true);
        expect(photos[0]!.closest("figure")!.className).toContain("xl:hidden");
        expect(steps.some((step) => step.contains(photos[1]!))).toBe(false);
        expect(photos[1]!.closest("figure")!.className).toContain("hidden");
        expect(photos[1]!.closest("figure")!.className).toContain("xl:block");
    });
});

import { render, screen, within } from "@testing-library/react";
import type { PlaceView } from "@/lib/area/view";
import { RightColumn } from "./RightColumn";

// Made-up places for the bar states; the bar percents stand for the answer's (DA-48) and are drawn as they are given, never worked out.
const stamp: PlaceView["stamp"] = { name: "NaPTAN", icon: "source-stop" };
const place = (
    recordId: string,
    bar: number | null,
    overrides: Partial<PlaceView> = {},
): PlaceView => ({
    recordId,
    name: `Place ${recordId}`,
    kind: "Bus stop",
    icon: "bus",
    display: "120 m",
    walking: "2 min walk",
    stamp,
    bar,
    ...overrides,
});

function ledger(places: PlaceView[]) {
    render(<RightColumn postcode="NB1 4XY" places={places} />);
    return screen.getByRole("complementary", { name: "Places near NB1 4XY" });
}
const itemOf = (column: HTMLElement, name: string) =>
    within(column)
        .getAllByRole("listitem")
        .find((item) => item.textContent?.includes(name))!;
const barOf = (item: HTMLElement) => item.querySelector<HTMLElement>("[data-distance-bar]");

describe("RightColumn: the distance bars (DA-48)", () => {
    it("draws a bar whose fill width is the answer's percent", () => {
        const column = ledger([place("A", 9), place("B", 100)]);
        const a = barOf(itemOf(column, "Place A"));
        expect(a).toHaveAttribute("data-distance-bar", "9");
        expect(a?.querySelector<HTMLElement>("[data-bar-fill]")?.style.width).toBe("9%");
        expect(
            barOf(itemOf(column, "Place B"))?.querySelector<HTMLElement>("[data-bar-fill]")?.style
                .width,
        ).toBe("100%");
    });

    it("draws no bar for a place with no bar, never a bar of 0 (rule 7)", () => {
        const column = ledger([place("A", null, { display: "Not known" })]);
        expect(barOf(itemOf(column, "Place A"))).toBeNull();
    });

    it("gives a real 0% place a small visible minimum mark, distinct from no bar (founder: 'Yes, a minimum mark')", () => {
        const column = ledger([place("A", 0), place("B", null)]);
        const zero = barOf(itemOf(column, "Place A"));
        expect(zero).toHaveAttribute("data-distance-bar", "0");
        const fill = zero?.querySelector<HTMLElement>("[data-bar-fill]");
        expect(fill).toHaveAttribute("data-minimum-mark");
        expect(fill?.className).toMatch(/\bmin-w-1\b/);
        expect(barOf(itemOf(column, "Place B"))).toBeNull();
    });

    it("marks only a 0% bar as the minimum mark", () => {
        const column = ledger([place("A", 9)]);
        expect(
            barOf(itemOf(column, "Place A"))?.querySelector("[data-bar-fill]"),
        ).not.toHaveAttribute("data-minimum-mark");
    });

    it("hides the bars from screen readers, as the distance text beside them carries the value", () => {
        const column = ledger([place("A", 9)]);
        const item = itemOf(column, "Place A");
        expect(barOf(item)).toHaveAttribute("aria-hidden", "true");
        expect(item).toHaveTextContent("120 m");
    });

    it("tints each bar with its place's category colour", () => {
        const column = ledger([place("A", 50, { icon: "school" })]);
        expect(barOf(itemOf(column, "Place A"))?.querySelector("[data-bar-fill]")).toHaveAttribute(
            "data-pin",
            "schools",
        );
    });

    it("says what the bar shows only when a bar is drawn", () => {
        expect(ledger([place("A", 9)])).toHaveTextContent("The bar shows relative distance.");
    });

    it("does not say it when no place has a bar", () => {
        expect(ledger([place("A", null)])).not.toHaveTextContent("bar shows");
    });
});
